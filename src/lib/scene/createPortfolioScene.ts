import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { asset } from '$app/paths';
import type { ScreenQuad } from './projectElementToQuad.js';
import { createDeskSound } from './createDeskSound.js';
import { createCoffeeInteraction } from './createCoffeeInteraction.js';
import { createForegroundPresentation } from './createForegroundPresentation.js';
import { createPrinterPaper } from './createPrinterPaper.js';
import { createPopAnimation, withBottomPivot } from './createPopAnimation.js';
import { CARD_MESH_NAMES, type CardMeshName } from './deviceScreens.js';
import { disposeModel, findDeskParts } from './deskModel.js';
import {
	createFlatScreen,
	measureCardFace,
	measureLaptopScreen,
	type CardFace,
	type FlatScreen,
	type SurfaceCorners
} from './screenSurfaces.js';

type ThemeChangeOptions = { playSound?: boolean; manual?: boolean };

export type PortfolioScene = {
	enterFocus: (target: FocusTarget) => void;
	panOverview: (direction: -1 | 1) => void;
	getScreenQuad: (target: ScreenTarget) => ScreenQuad | null;
	getCardProjection: (
		name: CardMeshName
	) => { quad: ScreenQuad; aspect: number; foreground: boolean } | null;
	getForegroundMaskPath: () => string;
	setDarkMode: (value: boolean, options?: ThemeChangeOptions) => void;
	setSoundEnabled: (value: boolean) => void;
	exitFocus: () => void;
	dispose: () => void;
};

export type ScreenTarget = 'laptop' | 'phone' | 'embedded';
type ForegroundTarget = 'card' | 'printer';
export type FocusTarget = ScreenTarget | ForegroundTarget;
export type HoverTarget = FocusTarget | 'lamp' | 'headphones' | 'coffee' | null;

type SceneEvents = {
	onError: () => void;
	onFrame: () => void;
	onHoverChange: (target: HoverTarget) => void;
	onFocusChange: (focused: FocusTarget | null) => void;
	onFocusReady: () => void;
	onThemeChange: (darkMode: boolean, manual: boolean) => void;
	onSoundChange: (enabled: boolean) => void;
	initialDarkMode: boolean;
	initialSoundEnabled: boolean;
};

const CAMERA = {
	overviewDistance: 1.08,
	focusDistance: 0.18,
	overviewHeight: 0.33,
	focusHeight: 0.045,
	phoneOverviewHeight: 0.43,
	phoneFocusHeight: 0.1,
	phoneFocusAspect: 1.35,
	desktopFocusAspect: 1.45,
	focusDuration: 1000,
	flatAimFraction: 0.22,
	flatTravelEnd: 0.82,
	themeDuration: 500,
	yawLimit: 0.38,
	pitchLimit: 0.18,
	panLimit: 0.55,
	cursorYaw: 0.032,
	cursorPitch: 0.018,
	rotationLerp: 0.08,
	lift: 0.015
} as const;

const FLAT_DEVICE_LIFT = 0.008;
const PROP_LIFT = 0.012;

type LiftTarget = NonNullable<HoverTarget>;

/** Objects that rise a little while their target is hovered or focused. */
type Lift = {
	parts: { object: THREE.Object3D; startY: number }[];
	height: number;
	isRaised: () => boolean;
	amount: number;
};

function isForegroundTarget(target: HoverTarget): target is ForegroundTarget {
	return target === 'card' || target === 'printer';
}

function smoothstep(value: number) {
	const t = THREE.MathUtils.clamp(value, 0, 1);
	return t * t * (3 - 2 * t);
}

export function createPortfolioScene(
	container: HTMLDivElement,
	canvas: HTMLCanvasElement,
	tooltip: HTMLDivElement,
	{
		onError,
		onFrame,
		onHoverChange,
		onFocusChange,
		onFocusReady,
		onThemeChange,
		onSoundChange,
		initialDarkMode,
		initialSoundEnabled
	}: SceneEvents
): PortfolioScene {
	const scene = new THREE.Scene();
	const foreground = new THREE.Group();
	scene.add(foreground);
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const pop = createPopAnimation(reducedMotion);
	const deskSound = createDeskSound(() => soundEnabled);
	const darkBackground = new THREE.Color(0x14233a);
	const lightBackground = new THREE.Color(0xe7f0ff);
	const background = (initialDarkMode ? darkBackground : lightBackground).clone();
	scene.background = background;
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;

	const camera = new THREE.PerspectiveCamera(60, 1, 0.02, 10);
	const yaw = new THREE.Object3D();
	const pitch = new THREE.Object3D();
	yaw.add(pitch);
	pitch.add(camera);
	scene.add(yaw);
	const dayLighting = { ambient: 0.62, fill: 0.24, sunlight: 1.8 };
	const ambientLight = new THREE.HemisphereLight(
		0xdce7ff,
		0x35394a,
		initialDarkMode ? 0.6 : dayLighting.ambient
	);
	scene.add(ambientLight);
	const keyLight = new THREE.DirectionalLight(0xf1f5ff, initialDarkMode ? 0.65 : dayLighting.fill);
	keyLight.position.set(3, 10, 10);
	scene.add(keyLight);
	const daylight = new THREE.DirectionalLight(0xffe9c5, initialDarkMode ? 0 : dayLighting.sunlight);
	daylight.castShadow = true;
	daylight.shadow.mapSize.set(2048, 2048);
	daylight.shadow.camera.left = -1;
	daylight.shadow.camera.right = 1;
	daylight.shadow.camera.top = 1;
	daylight.shadow.camera.bottom = -1;
	daylight.shadow.camera.near = 0.1;
	daylight.shadow.camera.far = 5;
	daylight.shadow.bias = -0.0001;
	// Keep the model's broad surfaces from sampling their own shadow map depth.
	daylight.shadow.normalBias = 0.005;
	daylight.target.position.set(0, -0.05, 0);
	scene.add(daylight, daylight.target);
	const lampLight = new THREE.SpotLight(0xffc77f, initialDarkMode ? 1.2 : 0, 0.8, 0.95, 0.8);
	lampLight.castShadow = true;
	lampLight.shadow.mapSize.set(1024, 1024);
	lampLight.shadow.bias = -0.0001;
	lampLight.shadow.normalBias = 0.005;
	scene.add(lampLight, lampLight.target);
	const screenObject = new THREE.Object3D();
	screenObject.visible = false;

	// Hover and tooltip
	let hovered: HoverTarget = null;
	let tooltipAnchor: HoverTarget = null;
	let lampExitUntil = 0;
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	let hoverX = 0;
	let hoverY = 0;

	// Focus: which object the camera is moving to, and how far along it is
	let focused: FocusTarget | null = null;
	let lastFocused: ScreenTarget = 'laptop';
	let focusRequested: FocusTarget | null = null;
	let focusAmount = 0;
	let focusFrom = 0;
	let focusStarted = 0;
	let focusReady = false;
	let cameraDistance: number = CAMERA.overviewDistance;

	// Theme and sound
	let darkMode = initialDarkMode;
	let themeAmount = initialDarkMode ? 1 : 0;
	let themeFrom = themeAmount;
	let themeStarted = 0;
	let soundEnabled = initialSoundEnabled;

	// Pointer, drag, and touch input
	let dragMode: 'overview' | 'foreground' | null = null;
	let dragged = false;
	let activePointer: number | undefined;
	let startX = 0;
	let startY = 0;
	let lastX = 0;
	let lastY = 0;
	const touchPoints = new Map<number, { x: number; y: number }>();
	let multiTouch: 'desk' | 'paper' | null = null;
	let touchPreview = false;
	let touchPreviewTimer: ReturnType<typeof setTimeout> | undefined;
	const cursorOffset = new THREE.Vector2();

	// Camera rotation and pan that input aims for
	let targetYaw = 0;
	let targetPitch = 0;
	let targetPan = 0;
	const viewTarget = new THREE.Vector3();

	// The card or CV paper held in front of the camera
	let activePresentation:
		| { target: ForegroundTarget; motion: ReturnType<typeof createForegroundPresentation> }
		| undefined;
	let presentationAmount = 0;
	let presentationFrom = 0;
	let presentationStarted = 0;
	let foregroundReady = false;
	const foregroundRotation = new THREE.Euler(0, 0, 0, 'YXZ');
	const foregroundQuaternion = new THREE.Quaternion();
	const foregroundBounds = new THREE.Box3();
	const paperView = { zoom: 1, pan: new THREE.Vector2() };

	// Hover lifts
	const lifts: Partial<Record<LiftTarget, Lift>> = {};
	const liftOf = (target: LiftTarget) => lifts[target]?.amount ?? 0;

	// Parts of the loaded model
	let desk: THREE.Object3D | undefined;
	let deskPlate: THREE.Object3D | undefined;
	let laptop: THREE.Object3D | undefined;
	let screenMesh: THREE.Mesh | undefined;
	let phone: THREE.Object3D | undefined;
	let phoneScreen: FlatScreen | undefined;
	let embedded: THREE.Object3D | undefined;
	let embeddedScreen: FlatScreen | undefined;
	let lamp: THREE.Object3D | undefined;
	let lampBulbMaterial: THREE.MeshStandardMaterial | undefined;
	let headphone: THREE.Object3D | undefined;
	let headphoneStand: THREE.Object3D | undefined;
	let cardHolder: THREE.Object3D | undefined;
	const cardFaces = new Map<CardMeshName, CardFace>();
	let cardPresentation: ReturnType<typeof createForegroundPresentation> | undefined;
	let printer: THREE.Object3D | undefined;
	let printerPaper: ReturnType<typeof createPrinterPaper>;
	let mug: THREE.Object3D | undefined;
	let coffee: ReturnType<typeof createCoffeeInteraction> | undefined;
	let laptopTopY = 0;

	// Pop-in animation groups
	let deskPopGroup: THREE.Group | undefined;
	let lampPopGroup: THREE.Group | undefined;
	const propPopGroups: THREE.Group[] = [];

	// The laptop screen surface, in the screen mesh's local space and in the world
	const localScreenCenter = new THREE.Vector3();
	const localScreenCorners: SurfaceCorners = [
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3(),
		new THREE.Vector3()
	];
	let screenSurfaceWidth = 0;
	let screenSurfaceHeight = 0;
	const screenPosition = new THREE.Vector3();
	const screenOffset = new THREE.Vector3();

	// Tooltip anchors above each object
	const tooltipPosition = new THREE.Vector3();
	const lampAnchor = new THREE.Vector3();
	const headphoneAnchor = new THREE.Vector3();
	const cardAnchor = new THREE.Vector3();
	const printerAnchor = new THREE.Vector3();

	// Render loop
	let disposed = false;
	let frameId = 0;
	let lastFrameTime = performance.now();
	let restingDevice = false;

	// Reused every frame to avoid allocating
	const raycaster = new THREE.Raycaster();
	const pointer = new THREE.Vector2();
	const projectedCorner = new THREE.Vector3();
	const screenPlane = new THREE.Plane();
	const screenIntersection = new THREE.Vector3();
	const screenLocal = new THREE.Vector3();
	const screenNormal = new THREE.Vector3();
	const inverseScreenRotation = new THREE.Quaternion();
	const cameraWorld = new THREE.Vector3();
	const flatScreenPosition = new THREE.Vector3();
	const flatStartPosition = new THREE.Vector3();
	const flatStartRotation = new THREE.Quaternion();
	const flatEndPosition = new THREE.Vector3();
	const flatEndRotation = new THREE.Quaternion();
	const flatScreenUp = new THREE.Vector3();
	const flatApproachUp = new THREE.Vector3();
	const flatApproachRotation = new THREE.Quaternion();
	const lookAtMatrix = new THREE.Matrix4();
	const inverseRigRotation = new THREE.Quaternion();
	const maskTriangle = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

	const projectQuad = (
		mesh: THREE.Mesh,
		corners: SurfaceCorners,
		frontOnly = false
	): ScreenQuad | null => {
		const rect = canvas.getBoundingClientRect();
		let clipped = false;
		const project = (corner: THREE.Vector3) => {
			projectedCorner.copy(corner).applyMatrix4(mesh.matrixWorld).project(camera);
			if (projectedCorner.z < -1 || projectedCorner.z > 1) clipped = true;
			return {
				x: rect.left + (projectedCorner.x * 0.5 + 0.5) * rect.width,
				y: rect.top + (0.5 - projectedCorner.y * 0.5) * rect.height
			};
		};
		const quad = [
			project(corners[0]),
			project(corners[1]),
			project(corners[2]),
			project(corners[3])
		] as const;
		if (frontOnly) {
			const [a, b, c] = quad;
			const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
			if (clipped || area <= 0.01) return null;
		}
		return quad;
	};

	const isWithin = (object: THREE.Object3D, parent: THREE.Object3D) => {
		for (let current: THREE.Object3D | null = object; current; current = current.parent) {
			if (current === parent) return true;
		}
		return false;
	};
	const pointRayAtCursor = (clientX: number, clientY: number) => {
		const rect = canvas.getBoundingClientRect();
		pointer.set(
			((clientX - rect.left) / rect.width) * 2 - 1,
			-((clientY - rect.top) / rect.height) * 2 + 1
		);
		camera.updateWorldMatrix(true, false);
		raycaster.setFromCamera(pointer, camera);
	};
	const hitForeground = (clientX: number, clientY: number) => {
		pointRayAtCursor(clientX, clientY);
		foregroundBounds.setFromObject(foreground).expandByScalar(0.012);
		return raycaster.ray.intersectsBox(foregroundBounds);
	};
	const hitTarget = (clientX: number, clientY: number): HoverTarget => {
		pointRayAtCursor(clientX, clientY);
		if (!laptop || !desk || !pop.finished) return null;
		const hit = raycaster.intersectObjects([laptop, desk], true)[0];
		if (hit && lamp && isWithin(hit.object, lamp)) return 'lamp';
		if (
			hit &&
			((headphone && isWithin(hit.object, headphone)) ||
				(headphoneStand && isWithin(hit.object, headphoneStand)))
		)
			return 'headphones';
		if (hit && cardHolder && isWithin(hit.object, cardHolder)) return 'card';
		if (hit && printer && printerPaper && isWithin(hit.object, printer)) return 'printer';
		if (hit && coffee && mug && isWithin(hit.object, mug)) return 'coffee';
		if (hit && phone && isWithin(hit.object, phone)) return 'phone';
		if (hit && embedded && isWithin(hit.object, embedded)) return 'embedded';
		if (hit && isWithin(hit.object, laptop)) return 'laptop';
		if (!screenSurfaceWidth) return null;
		screenNormal.set(0, 0, 1).applyQuaternion(screenObject.quaternion);
		screenPlane.setFromNormalAndCoplanarPoint(screenNormal, screenObject.position);
		if (!raycaster.ray.intersectPlane(screenPlane, screenIntersection)) return null;
		if (hit && hit.distance < raycaster.ray.origin.distanceTo(screenIntersection)) return null;
		inverseScreenRotation.copy(screenObject.quaternion).invert();
		screenLocal
			.copy(screenIntersection)
			.sub(screenObject.position)
			.applyQuaternion(inverseScreenRotation);
		return Math.abs(screenLocal.x) <= screenSurfaceWidth / 2 &&
			Math.abs(screenLocal.y) <= screenSurfaceHeight / 2
			? 'laptop'
			: null;
	};
	const setHovered = (next: HoverTarget) => {
		canvas.style.cursor = next ? 'pointer' : dragMode ? 'grabbing' : 'grab';
		if (hovered === next) return;
		hovered = next;
		if (next) tooltipAnchor = next;
		onHoverChange(next);
	};
	const updateHover = (next: HoverTarget, clientX: number, clientY: number) => {
		hoverX = clientX;
		hoverY = clientY;
		if (next === 'lamp') {
			clearTimeout(hoverTimer);
			hoverTimer = undefined;
			lampExitUntil = 0;
			setHovered('lamp');
			return;
		}
		if (hovered === 'lamp') {
			lampExitUntil = performance.now() + 320;
			setHovered(null);
		}
		if (next === 'laptop' && performance.now() < lampExitUntil) {
			if (!hoverTimer) {
				hoverTimer = setTimeout(() => {
					hoverTimer = undefined;
					if (!focused && !dragMode && hitTarget(hoverX, hoverY) === 'laptop') setHovered('laptop');
				}, lampExitUntil - performance.now());
			}
			return;
		}
		if (next !== 'laptop') {
			clearTimeout(hoverTimer);
			hoverTimer = undefined;
		}
		setHovered(next);
	};
	const setDarkMode = (
		next: boolean,
		{ playSound = false, manual = false }: ThemeChangeOptions = {}
	) => {
		if (darkMode === next) return;
		restingDevice = false;
		if (playSound) void deskSound.play(next ? 'lamp-on' : 'lamp-off', true);
		themeFrom = themeAmount;
		themeStarted = performance.now();
		darkMode = next;
		onThemeChange(next, manual);
	};
	const setSoundEnabled = (next: boolean) => {
		soundEnabled = next;
		if (!next) deskSound.stop();
		else if (navigator.userActivation?.isActive) void deskSound.unlock();
	};
	const endDrag = () => {
		if (activePointer !== undefined && canvas.hasPointerCapture(activePointer))
			canvas.releasePointerCapture(activePointer);
		activePointer = undefined;
		dragMode = null;
	};
	const panOverviewBy = (distance: number) => {
		targetPan = THREE.MathUtils.clamp(targetPan + distance, -CAMERA.panLimit, CAMERA.panLimit);
		setHovered(null);
	};
	const zoomPaper = (factor: number, clientX: number, clientY: number, dx = 0, dy = 0) => {
		const rect = canvas.getBoundingClientRect();
		const next = THREE.MathUtils.clamp(paperView.zoom * factor, 1, 4);
		const ratio = next / paperView.zoom;
		if (paperView.zoom === 1 && next > 1) foregroundRotation.set(0, 0, 0);
		paperView.pan.multiplyScalar(ratio);
		paperView.pan.x +=
			dx / rect.width + (1 - ratio) * ((clientX - rect.left - dx) / rect.width - 0.5);
		paperView.pan.y +=
			dy / rect.height + (1 - ratio) * ((clientY - rect.top - dy) / rect.height - 0.5);
		paperView.zoom = next;
	};
	const onWheel = (event: WheelEvent) => {
		if (focused !== 'printer' || !foregroundReady) return;
		event.preventDefault();
		const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
		const change = THREE.MathUtils.clamp(-event.deltaY * units * 0.002, -0.55, 0.55);
		zoomPaper(Math.exp(change), event.clientX, event.clientY);
	};
	const onContextMenu = (event: PointerEvent) => {
		if (event.pointerType === 'touch' || touchPoints.size) event.preventDefault();
	};
	const clearTouchPreview = () => {
		clearTimeout(touchPreviewTimer);
		touchPreviewTimer = undefined;
		if (touchPreview) setHovered(null);
		touchPreview = false;
	};
	const finishTouchPointer = (pointerId: number) => {
		touchPoints.delete(pointerId);
		if (!multiTouch) return false;
		if (touchPoints.size === 0) {
			multiTouch = null;
			endDrag();
			canvas.style.cursor = 'grab';
		}
		return true;
	};
	const setFocused = (next: FocusTarget | null) => {
		if (focused === next) return;
		if (
			next &&
			!focused &&
			((focusAmount > 0 && next !== lastFocused) ||
				(activePresentation && next !== activePresentation.target))
		) {
			focusRequested = next;
			return;
		}
		focusRequested = null;
		restingDevice = false;
		if (isForegroundTarget(next) && !activePresentation) {
			const motion = next === 'card' ? cardPresentation : printerPaper?.presentation;
			if (!motion) return;
			activePresentation = { target: next, motion };
			foregroundRotation.set(0, 0, 0);
			paperView.zoom = 1;
			paperView.pan.set(0, 0);
		}
		endDrag();
		clearTouchPreview();
		touchPoints.clear();
		multiTouch = null;
		foregroundReady = false;
		focusReady = false;
		cursorOffset.set(0, 0);
		clearTimeout(hoverTimer);
		hoverTimer = undefined;
		if ((next === 'phone' || next === 'embedded') && focusAmount === 0) {
			camera.getWorldPosition(flatStartPosition);
			camera.getWorldQuaternion(flatStartRotation);
		}
		presentationFrom = presentationAmount;
		presentationStarted = performance.now();
		focused = next;
		if (next && !isForegroundTarget(next)) lastFocused = next;
		focusFrom = focusAmount;
		focusStarted = performance.now();
		setHovered(null);
		canvas.style.cursor = next ? 'default' : 'grab';
		onFocusChange(next);
	};
	const onPointerDown = (event: PointerEvent) => {
		const touch = event.pointerType === 'touch';
		if (!touch && event.button !== 0) return;
		if (navigator.userActivation?.isActive) void deskSound.unlock();
		if (touch && (!focused || (focused === 'printer' && foregroundReady))) {
			touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
			if (touchPoints.size > 1) {
				multiTouch = focused === 'printer' ? 'paper' : 'desk';
				clearTouchPreview();
				setHovered(null);
				canvas.setPointerCapture(event.pointerId);
				return;
			}
		}
		if (dragMode) return;
		if (focused && (!foregroundReady || !hitForeground(event.clientX, event.clientY))) return;
		clearTouchPreview();
		clearTimeout(hoverTimer);
		hoverTimer = undefined;
		dragMode = focused ? 'foreground' : 'overview';
		dragged = false;
		activePointer = event.pointerId;
		startX = lastX = event.clientX;
		startY = lastY = event.clientY;
		canvas.setPointerCapture(event.pointerId);
		canvas.style.cursor = 'grabbing';
		if (touch && !focused) {
			const initialTarget = hitTarget(startX, startY);
			touchPreviewTimer = setTimeout(() => {
				if (activePointer !== event.pointerId || dragged || focused) return;
				const target = hitTarget(lastX, lastY) ?? initialTarget;
				if (!target || (target === 'coffee' && coffee?.active)) return;
				touchPreview = true;
				setHovered(target);
			}, 350);
		}
	};
	const onPointerMove = (event: PointerEvent) => {
		const previous = touchPoints.get(event.pointerId);
		const { clientX, clientY } = event;
		if (previous) touchPoints.set(event.pointerId, { x: clientX, y: clientY });
		if (multiTouch) {
			if (!previous || touchPoints.size !== 2) return;
			if (multiTouch === 'desk') panOverviewBy((previous.x - clientX) * 0.0015);
			else {
				const other = [...touchPoints].find(([id]) => id !== event.pointerId)?.[1];
				if (!other) return;
				const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
				const distance = Math.hypot(clientX - other.x, clientY - other.y);
				if (oldDistance > 0) {
					zoomPaper(
						distance / oldDistance,
						(clientX + other.x) / 2,
						(clientY + other.y) / 2,
						(clientX - previous.x) / 2,
						(clientY - previous.y) / 2
					);
				}
			}
			return;
		}
		if (dragMode) {
			if (activePointer !== event.pointerId) return;
			const dragThreshold = event.pointerType === 'touch' ? 14 : 5;
			if (Math.hypot(clientX - startX, clientY - startY) > dragThreshold) dragged = true;
			if (dragged) {
				clearTouchPreview();
				const dx = event.clientX - lastX;
				const dy = event.clientY - lastY;
				if (focused === 'printer' && paperView.zoom > 1) zoomPaper(1, clientX, clientY, dx, dy);
				else if (dragMode === 'foreground') {
					foregroundRotation.y += dx * 0.012;
					foregroundRotation.x = THREE.MathUtils.clamp(
						foregroundRotation.x + dy * 0.008,
						-0.8,
						0.8
					);
				} else {
					targetYaw = THREE.MathUtils.clamp(
						targetYaw - dx * 0.003,
						-CAMERA.yawLimit,
						CAMERA.yawLimit
					);
					targetPitch = THREE.MathUtils.clamp(
						targetPitch - dy * 0.0025,
						-CAMERA.pitchLimit,
						CAMERA.pitchLimit
					);
					setHovered(null);
				}
			}
			lastX = event.clientX;
			lastY = event.clientY;
			return;
		}
		if (event.pointerType === 'touch') return;
		clearTouchPreview();
		if (focused) {
			canvas.style.cursor =
				foregroundReady && hitForeground(event.clientX, event.clientY) ? 'grab' : 'default';
			return;
		}
		const target = hitTarget(event.clientX, event.clientY);
		if (event.pointerType === 'mouse')
			cursorOffset.set(pointer.x * CAMERA.cursorYaw, -pointer.y * CAMERA.cursorPitch);
		updateHover(target === 'coffee' && coffee?.active ? null : target, clientX, clientY);
	};
	const onPointerUp = (event: PointerEvent) => {
		if (navigator.userActivation?.isActive) void deskSound.unlock();
		if (finishTouchPointer(event.pointerId)) return;
		if (!dragMode || activePointer !== event.pointerId) return;
		const mode = dragMode;
		endDrag();
		clearTimeout(touchPreviewTimer);
		if (touchPreview) {
			touchPreviewTimer = setTimeout(clearTouchPreview, 1800);
			return;
		}
		if (mode === 'foreground') {
			canvas.style.cursor = hitForeground(event.clientX, event.clientY) ? 'grab' : 'default';
			return;
		}
		const target = hitTarget(event.clientX, event.clientY);
		if (
			!dragged &&
			(target === 'laptop' ||
				target === 'phone' ||
				target === 'embedded' ||
				isForegroundTarget(target))
		)
			setFocused(target);
		else if (!dragged && target === 'lamp')
			setDarkMode(!darkMode, { playSound: true, manual: true });
		else if (!dragged && target === 'headphones') {
			setSoundEnabled(!soundEnabled);
			onSoundChange(soundEnabled);
		} else if (!dragged && target === 'coffee' && coffee?.sip(cameraWorld)) setHovered(null);
		if (!focused && event.pointerType !== 'touch')
			updateHover(
				target === 'coffee' && coffee?.active ? null : target,
				event.clientX,
				event.clientY
			);
	};
	const onPointerCancel = (event: PointerEvent) => {
		if (finishTouchPointer(event.pointerId) || activePointer !== event.pointerId) return;
		clearTouchPreview();
		endDrag();
		cursorOffset.set(0, 0);
		clearTimeout(hoverTimer);
		hoverTimer = undefined;
		setHovered(null);
		if (focused) canvas.style.cursor = 'default';
	};
	const onPointerLeave = (event: PointerEvent) => {
		if (event.pointerType === 'touch' && touchPreview) return;
		cursorOffset.set(0, 0);
		if (!dragMode) {
			clearTimeout(hoverTimer);
			hoverTimer = undefined;
			setHovered(null);
			if (focused) canvas.style.cursor = 'default';
		}
	};
	const onResize = () => {
		const { clientWidth: width, clientHeight: height } = container;
		if (!width || !height) return;
		restingDevice = false;
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		renderer.setSize(width, height);
	};
	const onContextRestored = () => (restingDevice = false);
	canvas.style.cursor = 'grab';
	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerCancel);
	canvas.addEventListener('pointerleave', onPointerLeave);
	canvas.addEventListener('contextmenu', onContextMenu);
	canvas.addEventListener('wheel', onWheel, { passive: false });
	canvas.addEventListener('webglcontextrestored', onContextRestored);
	const resizeObserver = new ResizeObserver(onResize);
	resizeObserver.observe(container);
	onResize();

	const loader = new GLTFLoader();
	void loader
		.loadAsync(asset('models/desk-setup.glb'))
		.then(({ scene: model }) => {
			if (disposed) {
				disposeModel(model);
				return;
			}
			const parts = findDeskParts(model);
			if (!parts) {
				console.error('Desk model is missing a required interactive mesh');
				disposeModel(model);
				onError();
				return;
			}
			desk = model;
			laptop = parts.laptop;
			screenMesh = parts.laptopScreen;
			deskPlate = parts.desk;
			lamp = parts.lamp;
			phone = parts.phone;
			embedded = parts.embedded;
			headphone = parts.headphone;
			headphoneStand = parts.headphoneStand;
			cardHolder = parts.cardHolder;
			mug = parts.mug;
			if (parts.printer) {
				printer = parts.printer.base;
				printerPaper = createPrinterPaper(
					printer,
					parts.printer.paper,
					foreground,
					renderer.capabilities.getMaxAnisotropy()
				);
			}
			phoneScreen = createFlatScreen(parts.phoneScreen, true);
			embeddedScreen = createFlatScreen(parts.embeddedScreen, false);
			cardHolder.traverse((mesh) => {
				// The loader keeps the Blender name in userData when sanitizing names like Card.001.
				const name = CARD_MESH_NAMES.find((name) => name === mesh.userData.name);
				if (!name || !(mesh instanceof THREE.Mesh)) return;
				const face = measureCardFace(mesh);
				if (face) cardFaces.set(name, face);
				mesh.material = new THREE.MeshStandardMaterial({
					color: 0xf7fbff,
					roughness: 0.9,
					emissive: 0xf7fbff,
					emissiveIntensity: 0.35,
					side:
						mesh.geometry.getAttribute('position').count === 4 ? THREE.DoubleSide : THREE.FrontSide
				});
			});
			const corners = cardFaces.get('Card')?.corners;
			if (!corners) throw new Error('The front card needs UVs at all four corners');
			cardPresentation = createForegroundPresentation(parts.frontCard, corners, foreground);
			scene.add(desk);
			laptopTopY = new THREE.Box3().setFromObject(laptop).max.y;
			const plateBounds = new THREE.Box3().setFromObject(deskPlate);
			const lampBounds = new THREE.Box3().setFromObject(lamp);
			const bulbBounds = new THREE.Box3().setFromObject(parts.lampBulb);
			desk.traverse((object) => {
				if (!(object instanceof THREE.Mesh)) return;
				object.castShadow = object !== deskPlate && !isWithin(object, parts.lamp);
				object.receiveShadow = true;
			});
			lampBulbMaterial = new THREE.MeshStandardMaterial({
				color: 0xffead3,
				roughness: 0.35,
				emissive: 0xffc77f,
				emissiveIntensity: darkMode ? 1.6 : 0
			});
			parts.lampBulb.material = lampBulbMaterial;
			lampBounds.getCenter(lampAnchor);
			lampAnchor.y = lampBounds.max.y + 0.05;
			const headphoneBounds = new THREE.Box3()
				.setFromObject(parts.headphone)
				.expandByObject(parts.headphoneStand);
			headphoneBounds.getCenter(headphoneAnchor);
			headphoneAnchor.y = headphoneBounds.max.y + 0.05;
			const cardHolderBounds = new THREE.Box3().setFromObject(cardHolder);
			cardHolderBounds.getCenter(cardAnchor);
			cardAnchor.y = cardHolderBounds.max.y + 0.05;
			if (printer) {
				const bounds = new THREE.Box3().setFromObject(printer);
				bounds.getCenter(printerAnchor);
				printerAnchor.y = bounds.max.y + 0.05;
			}
			bulbBounds.getCenter(lampLight.position);
			lampLight.position.y = bulbBounds.min.y - 0.005;
			lampLight.target.position.set(
				lampLight.position.x - 0.12,
				plateBounds.max.y,
				lampLight.position.z + 0.09
			);
			const laptopScreen = measureLaptopScreen(screenMesh);
			localScreenCenter.copy(laptopScreen.center);
			for (const [index, corner] of laptopScreen.corners.entries())
				localScreenCorners[index].copy(corner);
			screenSurfaceWidth = laptopScreen.width;
			screenSurfaceHeight = laptopScreen.height;
			screenMesh.localToWorld(screenPosition.copy(localScreenCenter));
			screenObject.position.copy(screenPosition);
			const orientation = screenMesh.getWorldQuaternion(new THREE.Quaternion());
			const tilt = new THREE.Quaternion().setFromAxisAngle(
				new THREE.Vector3(1, 0, 0),
				laptopScreen.tilt
			);
			screenObject.quaternion.copy(orientation).multiply(tilt);
			screenOffset.set(0, 0, 1).applyQuaternion(screenObject.quaternion).multiplyScalar(0.0001);
			screenObject.position.add(screenOffset);
			yaw.position.copy(screenPosition);
			screenObject.visible = true;
			const props = [...desk.children].filter((object) => object !== deskPlate);
			deskPopGroup = withBottomPivot(desk, deskPlate);
			pop.add(deskPopGroup, 0, 580);
			for (const [index, object] of props.entries()) {
				const group = withBottomPivot(desk, object);
				propPopGroups.push(group);
				if (object === lamp) lampPopGroup = group;
				if (object === mug && parts.coffeeFluid)
					coffee = createCoffeeInteraction(group, parts.coffeeFluid, reducedMotion, {
						onDrink: () => void deskSound.play('sip', Boolean(navigator.userActivation?.isActive)),
						onSetDown: () => void deskSound.play('cup-down')
					});
				pop.add(group, 250 + index * 30, 500);
			}
			// Record start heights after the pop pivots are attached, since attaching moves them.
			const addLift = (
				target: LiftTarget,
				height: number,
				isRaised: () => boolean,
				...objects: THREE.Object3D[]
			) => {
				const parts = objects.map((object) => ({ object, startY: object.position.y }));
				lifts[target] = { parts, height, isRaised, amount: 0 };
			};
			const hoveredOnDesk = (target: LiftTarget) => () => hovered === target && !focused;
			// The phone and embedded board stay raised while the camera is still moving away from them.
			const flatDeviceInUse = (target: ScreenTarget) => () =>
				hovered === target || focused === target || (lastFocused === target && focusAmount > 0);
			addLift('laptop', CAMERA.lift, () => hovered === 'laptop' || focused === 'laptop', laptop);
			addLift('phone', FLAT_DEVICE_LIFT, flatDeviceInUse('phone'), phone);
			addLift('embedded', FLAT_DEVICE_LIFT, flatDeviceInUse('embedded'), embedded);
			addLift('lamp', PROP_LIFT, hoveredOnDesk('lamp'), lamp, lampLight);
			addLift('headphones', PROP_LIFT, hoveredOnDesk('headphones'), headphone, headphoneStand);
			addLift('card', PROP_LIFT, hoveredOnDesk('card'), cardHolder);
			if (printer) addLift('printer', PROP_LIFT, hoveredOnDesk('printer'), printer);
			const coffeeMug = mug;
			const sip = coffee;
			if (coffeeMug && sip) {
				const isRaised = () => hovered === 'coffee' && !focused && !sip.active;
				addLift('coffee', PROP_LIFT, isRaised, coffeeMug);
			}
			pop.start();
		})
		.catch((error: unknown) => {
			if (!disposed) {
				console.error('Could not load the desk model', error);
				onError();
			}
		});

	/** Scale each object in as the page opens. Returns the lamp's scale, which dims its light. */
	const updatePopIn = (now: number) => {
		if (deskPopGroup) pop.update(deskPopGroup, now);
		let lampPop = 1;
		for (const group of propPopGroups) {
			const scale = pop.update(group, now);
			if (group === lampPopGroup) lampPop = scale;
		}
		return lampPop;
	};

	const updateLifts = (liftEase: number) => {
		for (const lift of Object.values(lifts)) {
			lift.amount = THREE.MathUtils.lerp(lift.amount, lift.isRaised() ? lift.height : 0, liftEase);
			for (const { object, startY } of lift.parts) object.position.y = startY + lift.amount;
		}
	};

	/** Start a focus that was requested while another animation was still running. */
	const startRequestedFocus = () => {
		if (focusRequested && screenMesh && pop.finished && focusAmount === 0 && !activePresentation) {
			const requested = focusRequested;
			focusRequested = null;
			setFocused(requested);
		}
	};

	/** Blend the background and lights between day and night. Returns the blend's progress. */
	const updateTheme = (now: number, lampPop: number) => {
		const themeProgress = reducedMotion.matches
			? 1
			: smoothstep((now - themeStarted) / CAMERA.themeDuration);
		themeAmount = THREE.MathUtils.lerp(themeFrom, darkMode ? 1 : 0, themeProgress);
		background.copy(lightBackground).lerp(darkBackground, themeAmount);
		ambientLight.intensity = THREE.MathUtils.lerp(dayLighting.ambient, 0.6, themeAmount);
		keyLight.intensity = THREE.MathUtils.lerp(dayLighting.fill, 0.65, themeAmount);
		daylight.intensity = THREE.MathUtils.lerp(dayLighting.sunlight, 0, themeAmount);
		lampLight.intensity = 1.2 * themeAmount * Math.min(lampPop, 1);
		if (lampBulbMaterial) lampBulbMaterial.emissiveIntensity = 1.6 * themeAmount;
		return themeProgress;
	};

	/** Fly from the desk view to straight above the phone or embedded screen. */
	const moveCameraToFlatScreen = (flatScreen: FlatScreen, narrow: boolean) => {
		const isPhone = lastFocused === 'phone';
		flatScreen.mesh.localToWorld(flatScreenPosition.copy(flatScreen.center));
		flatScreenPosition.y += FLAT_DEVICE_LIFT - liftOf(lastFocused);
		flatScreenUp.copy(flatScreen.corners[0]).sub(flatScreen.corners[3]);
		flatScreenUp.transformDirection(flatScreen.mesh.matrixWorld);
		const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
		const phoneFill = narrow ? Math.min(0.84, 1 - 148 / container.clientHeight) : 0.9;
		const verticalFill = isPhone ? phoneFill : 0.78;
		const distance = Math.max(
			isPhone ? 0.07 : 0.06,
			flatScreen.height / (2 * halfFov * verticalFill),
			flatScreen.width / (2 * halfFov * camera.aspect * 0.88)
		);
		flatEndPosition.copy(flatScreenPosition);
		flatEndPosition.y += distance;
		lookAtMatrix.lookAt(flatEndPosition, flatScreenPosition, flatScreenUp);
		flatEndRotation.setFromRotationMatrix(lookAtMatrix);

		// Aim at the screen, approach it on a straight line, then align with its top edge.
		const aim = smoothstep(focusAmount / CAMERA.flatAimFraction);
		const travel = smoothstep(
			(focusAmount - CAMERA.flatAimFraction) / (CAMERA.flatTravelEnd - CAMERA.flatAimFraction)
		);
		const align = smoothstep((focusAmount - CAMERA.flatTravelEnd) / (1 - CAMERA.flatTravelEnd));
		camera.position.copy(flatStartPosition).lerp(flatEndPosition, travel);
		flatApproachUp.copy(flatScreenPosition).sub(flatStartPosition);
		flatApproachUp.y = 0;
		if (flatApproachUp.lengthSq() < 0.000001) flatApproachUp.copy(flatScreenUp);
		lookAtMatrix.lookAt(camera.position, flatScreenPosition, flatApproachUp.normalize());
		flatApproachRotation.setFromRotationMatrix(lookAtMatrix);
		pitch.worldToLocal(camera.position);
		pitch.getWorldQuaternion(inverseRigRotation).invert();
		camera.quaternion
			.copy(flatStartRotation)
			.slerp(flatApproachRotation, aim)
			.slerp(flatEndRotation, align)
			.premultiply(inverseRigRotation);
	};

	/** Orbit the desk overview, following drag and cursor, or move in on the laptop screen. */
	const moveDeskCamera = (narrow: boolean, ease: (factor: number) => number) => {
		const laptopDistance = Math.max(
			CAMERA.focusDistance,
			(CAMERA.focusDistance * (narrow ? CAMERA.phoneFocusAspect : CAMERA.desktopFocusAspect)) /
				camera.aspect
		);
		viewTarget.copy(screenPosition);
		viewTarget.x += targetPan * (1 - focusAmount);
		yaw.position.lerp(viewTarget, ease(0.1));
		cameraDistance = THREE.MathUtils.lerp(CAMERA.overviewDistance, laptopDistance, focusAmount);
		const cursorWeight =
			focused || activePresentation || reducedMotion.matches ? 0 : 1 - focusAmount;
		yaw.rotation.y = THREE.MathUtils.lerp(
			yaw.rotation.y,
			targetYaw * (1 - focusAmount) + cursorOffset.x * cursorWeight,
			ease(CAMERA.rotationLerp)
		);
		pitch.rotation.x = THREE.MathUtils.lerp(
			pitch.rotation.x,
			targetPitch * (1 - focusAmount) + cursorOffset.y * cursorWeight,
			ease(CAMERA.rotationLerp)
		);
		const cameraHeight = THREE.MathUtils.lerp(
			narrow ? CAMERA.phoneOverviewHeight : CAMERA.overviewHeight,
			narrow ? CAMERA.phoneFocusHeight : CAMERA.focusHeight,
			focusAmount
		);
		camera.position.set(0, cameraHeight, cameraDistance);
		viewTarget.x = yaw.position.x;
		camera.lookAt(viewTarget);
	};

	/** Bring the card or CV paper toward the camera, or put it back. */
	const updatePresentation = (now: number) => {
		if (!activePresentation) return;
		const opening = focused === activePresentation.target;
		const duration = activePresentation.target === 'printer' ? 1700 : CAMERA.focusDuration;
		const progress = reducedMotion.matches
			? 1
			: THREE.MathUtils.clamp((now - presentationStarted) / duration, 0, 1);
		presentationAmount = THREE.MathUtils.lerp(presentationFrom, opening ? 1 : 0, progress);
		activePresentation.motion.update(
			presentationAmount,
			camera,
			foregroundQuaternion.setFromEuler(foregroundRotation),
			activePresentation.target === 'printer' ? paperView : undefined
		);
		foregroundReady = opening && presentationAmount === 1;
		if (!opening && presentationAmount === 0) {
			if (presentationFrom >= 0.1)
				void deskSound.play(activePresentation.target === 'printer' ? 'paper-down' : 'card-down');
			activePresentation = undefined;
		}
	};

	const placeTooltip = () => {
		if (tooltipAnchor === 'lamp') {
			tooltipPosition.copy(lampAnchor);
			tooltipPosition.y += liftOf('lamp');
		} else if (tooltipAnchor === 'phone' && phoneScreen) {
			phoneScreen.mesh.localToWorld(tooltipPosition.copy(phoneScreen.center));
			tooltipPosition.y += 0.06;
		} else if (tooltipAnchor === 'embedded' && embeddedScreen) {
			embeddedScreen.mesh.localToWorld(tooltipPosition.copy(embeddedScreen.center));
			tooltipPosition.y += 0.06;
		} else if (tooltipAnchor === 'headphones' && headphone) {
			tooltipPosition.copy(headphoneAnchor);
			tooltipPosition.y += liftOf('headphones');
		} else if (tooltipAnchor === 'card') {
			tooltipPosition.copy(cardAnchor);
			tooltipPosition.y += liftOf('card');
		} else if (tooltipAnchor === 'printer') {
			tooltipPosition.copy(printerAnchor);
			tooltipPosition.y += liftOf('printer');
		} else if (tooltipAnchor === 'coffee' && mug) {
			mug.getWorldPosition(tooltipPosition);
			tooltipPosition.y += 0.075;
		} else
			tooltipPosition.set(screenPosition.x, laptopTopY + liftOf('laptop') + 0.06, screenPosition.z);
		tooltipPosition.project(camera);
		tooltip.style.left = `${(tooltipPosition.x * 0.5 + 0.5) * container.clientWidth}px`;
		tooltip.style.top = `${(-tooltipPosition.y * 0.5 + 0.5) * container.clientHeight}px`;
	};

	/**
	 * Leave the projected iframe alone once the camera and hover lifts have settled.
	 * Repainting WebGL and repositioning the frame during scrolling competes with browser input.
	 */
	const checkDeviceResting = (themeProgress: number) => {
		if (
			focused &&
			!isForegroundTarget(focused) &&
			focusReady &&
			themeProgress === 1 &&
			!coffee?.active
		) {
			const near = (value: number, target = 0) => Math.abs(value - target) < 0.00002;
			const propsSettled = Object.values(lifts).every((lift) =>
				near(lift.amount, lift.isRaised() ? lift.height : 0)
			);
			const cameraSettled =
				focused !== 'laptop' ||
				(near(yaw.rotation.y) &&
					near(pitch.rotation.x) &&
					yaw.position.distanceTo(screenPosition) < 0.00002);
			restingDevice = propsSettled && cameraSettled;
		}
	};

	const render = () => {
		if (disposed) return;
		frameId = requestAnimationFrame(render);
		const now = performance.now();
		const elapsedFrames = Math.min(now - lastFrameTime, 100) / (1000 / 60);
		lastFrameTime = now;
		if (restingDevice) return;
		// Frame-rate independent easing: the same factor per 60 Hz frame at any refresh rate.
		const ease = (factor: number) => 1 - (1 - factor) ** elapsedFrames;
		const lampPop = updatePopIn(now);
		coffee?.update(now);
		updateLifts(ease(0.08));
		startRequestedFocus();
		const themeProgress = updateTheme(now, lampPop);
		if (laptop && screenMesh) {
			const flatScreen =
				lastFocused === 'phone'
					? phoneScreen
					: lastFocused === 'embedded'
						? embeddedScreen
						: undefined;
			const elapsed = reducedMotion.matches
				? 1
				: THREE.MathUtils.clamp((now - focusStarted) / CAMERA.focusDuration, 0, 1);
			focusAmount = THREE.MathUtils.lerp(
				focusFrom,
				focused && !isForegroundTarget(focused) ? 1 : 0,
				flatScreen ? elapsed : smoothstep(elapsed)
			);
			screenMesh.localToWorld(screenPosition.copy(localScreenCenter));
			screenObject.position.copy(screenPosition).add(screenOffset);
			const narrow = container.clientWidth < 640;
			if (flatScreen && focusAmount > 0) moveCameraToFlatScreen(flatScreen, narrow);
			else moveDeskCamera(narrow, ease);
			camera.updateWorldMatrix(true, false);
			camera.getWorldPosition(cameraWorld);
			updatePresentation(now);
			daylight.position.set(cameraWorld.x - 0.8, cameraWorld.y + 0.82, cameraWorld.z + 0.2);
			placeTooltip();
		} else {
			camera.position.z = cameraDistance;
			camera.lookAt(0, 0, 0);
		}
		renderer.render(scene, camera);
		if (
			focused &&
			!focusReady &&
			(isForegroundTarget(focused) ? foregroundReady : focusAmount === 1)
		) {
			focusReady = true;
			onFocusReady();
		}
		onFrame();
		checkDeviceResting(themeProgress);
	};
	render();

	return {
		enterFocus: (target) => {
			if (screenMesh && phoneScreen && embeddedScreen && pop.finished) setFocused(target);
			else focusRequested = target;
		},
		panOverview: (direction) => {
			if (!focused) panOverviewBy(direction * 0.24);
		},
		getScreenQuad: (target) => {
			const flat = target === 'phone' ? phoneScreen : target === 'embedded' ? embeddedScreen : null;
			const mesh = target === 'laptop' ? screenMesh : flat?.mesh;
			if (!mesh || !screenObject.visible) return null;
			return projectQuad(mesh, flat?.corners ?? localScreenCorners);
		},
		getCardProjection: (name) => {
			const face = cardFaces.get(name);
			if (!face || !screenObject.visible) return null;
			const quad = projectQuad(face.mesh, face.corners, true);
			return quad && { quad, aspect: face.aspect, foreground: face.mesh.parent === foreground };
		},
		getForegroundMaskPath: () => {
			// The device iframes sit above WebGL, so mask them wherever a foreground mesh is visible.
			if (!foreground.children.length) return '';
			const { clientWidth: width, clientHeight: height } = container;
			let path = '';
			foreground.traverseVisible((object) => {
				if (!(object instanceof THREE.Mesh)) return;
				const positions = object.geometry.getAttribute('position');
				const indices = object.geometry.index;
				const count = indices?.count ?? positions.count;
				for (let index = 0; index + 2 < count; index += 3) {
					for (const [offset, point] of maskTriangle.entries()) {
						const vertex = indices ? indices.getX(index + offset) : index + offset;
						point
							.fromBufferAttribute(positions, vertex)
							.applyMatrix4(object.matrixWorld)
							.project(camera);
					}
					if (maskTriangle.some((point) => point.z < -1 || point.z > 1)) continue;
					const [a, b, c] = maskTriangle;
					const clockwise = (b.x - a.x) * (c.y - a.y) > (b.y - a.y) * (c.x - a.x);
					const toPixels = (point: THREE.Vector3) =>
						`${(point.x + 1) * width * 0.5} ${(1 - point.y) * height * 0.5}`;
					// A consistent winding makes overlapping triangles cover the same area of the mask.
					path += `M${toPixels(a)}L${toPixels(clockwise ? b : c)}L${toPixels(clockwise ? c : b)}Z`;
				}
			});
			return path;
		},
		setDarkMode,
		setSoundEnabled,
		exitFocus: () => {
			focusRequested = null;
			setFocused(null);
		},
		dispose: () => {
			if (disposed) return;
			disposed = true;
			endDrag();
			cancelAnimationFrame(frameId);
			clearTimeout(hoverTimer);
			clearTimeout(touchPreviewTimer);
			activePresentation?.motion.update(0, camera, foregroundQuaternion);
			resizeObserver.disconnect();
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerCancel);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			canvas.removeEventListener('contextmenu', onContextMenu);
			canvas.removeEventListener('wheel', onWheel);
			canvas.removeEventListener('webglcontextrestored', onContextRestored);
			if (desk) disposeModel(desk);
			deskSound.dispose();
			lampLight.shadow.dispose();
			daylight.shadow.dispose();
			renderer.dispose();
		}
	};
}
