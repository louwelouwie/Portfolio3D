import * as THREE from 'three';

/**
 * Where HTML is drawn on the desk. Each surface is measured once from its mesh in local space.
 * Every frame, the scene projects these corners to the viewport, and the page maps an iframe or
 * card element onto them with a CSS matrix3d transform (see projectElementToQuad.ts).
 */

/** Top left, top right, bottom right, bottom left, in the mesh's local space. */
export type SurfaceCorners = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** The laptop screen is tilted back, so its top and bottom edges sit at different depths. */
export type LaptopScreen = {
	center: THREE.Vector3;
	corners: SurfaceCorners;
	width: number;
	height: number;
	/** The screen's backward tilt around its local x axis, in radians. */
	tilt: number;
};

export function measureLaptopScreen(mesh: THREE.Mesh): LaptopScreen {
	mesh.geometry.computeBoundingBox();
	const localBounds = mesh.geometry.boundingBox!;
	const positions = mesh.geometry.getAttribute('position');
	let topZ = 0;
	let bottomZ = 0;
	for (let index = 0; index < positions.count; index++) {
		if (Math.abs(positions.getY(index) - localBounds.max.y) < 0.00001) topZ = positions.getZ(index);
		if (Math.abs(positions.getY(index) - localBounds.min.y) < 0.00001)
			bottomZ = positions.getZ(index);
	}
	return {
		center: new THREE.Vector3(
			(localBounds.min.x + localBounds.max.x) / 2,
			(localBounds.min.y + localBounds.max.y) / 2,
			(topZ + bottomZ) / 2
		),
		corners: [
			new THREE.Vector3(localBounds.min.x, localBounds.max.y, topZ),
			new THREE.Vector3(localBounds.max.x, localBounds.max.y, topZ),
			new THREE.Vector3(localBounds.max.x, localBounds.min.y, bottomZ),
			new THREE.Vector3(localBounds.min.x, localBounds.min.y, bottomZ)
		],
		width: localBounds.max.x - localBounds.min.x,
		height: Math.hypot(localBounds.max.y - localBounds.min.y, topZ - bottomZ),
		tilt: Math.atan2(topZ - bottomZ, localBounds.max.y - localBounds.min.y)
	};
}

/** A screen lying flat on the desk, such as the phone or the embedded board. */
export type FlatScreen = {
	mesh: THREE.Mesh;
	center: THREE.Vector3;
	corners: SurfaceCorners;
	width: number;
	height: number;
};

export function createFlatScreen(mesh: THREE.Mesh, portrait: boolean): FlatScreen {
	mesh.geometry.computeBoundingBox();
	const bounds = mesh.geometry.boundingBox!;
	const left = bounds.min.x + 0.001;
	const right = bounds.max.x - 0.001;
	const back = bounds.min.z + 0.001;
	const front = bounds.max.z - 0.001;
	const y = bounds.max.y + 0.0002;
	const point = (x: number, z: number) => new THREE.Vector3(x, y, z);
	return {
		mesh,
		center: point((left + right) / 2, (back + front) / 2),
		corners: portrait
			? [point(right, back), point(right, front), point(left, front), point(left, back)]
			: [point(left, back), point(right, back), point(right, front), point(left, front)],
		width: portrait ? front - back : right - left,
		height: portrait ? right - left : front - back
	};
}

/** A contact card face, located by the UV corners of its outward side. */
export type CardFace = { mesh: THREE.Mesh; corners: SurfaceCorners; aspect: number };

export function measureCardFace(mesh: THREE.Mesh): CardFace | null {
	const corners = getCardFaceCorners(mesh);
	if (!corners) return null;
	const topLeft = mesh.localToWorld(corners[0].clone());
	const bottomRight = mesh.localToWorld(corners[2].clone());
	const bottomLeft = mesh.localToWorld(corners[3].clone());
	const width = bottomLeft.distanceTo(bottomRight);
	const height = bottomLeft.distanceTo(topLeft);
	return width && height ? { mesh, corners, aspect: width / height } : null;
}

function getCardFaceCorners(mesh: THREE.Mesh): SurfaceCorners | null {
	const uv = mesh.geometry.getAttribute('uv');
	const positions = mesh.geometry.getAttribute('position');
	if (!uv || !positions) return null;
	const cornerAt = (u: number, v: number, front?: THREE.Vector3) => {
		let corner: THREE.Vector3 | null = null;
		let foremost = -Infinity;
		for (let index = 0; index < uv.count; index++) {
			if (uv.getX(index) !== u || uv.getY(index) !== v) continue;
			const point = new THREE.Vector3().fromBufferAttribute(positions, index);
			if (!front) return point;
			const depth = point.dot(front);
			if (depth > foremost) {
				corner = point;
				foremost = depth;
			}
		}
		return corner;
	};
	const readCorners = (front?: THREE.Vector3): SurfaceCorners | null => {
		const topLeft = cornerAt(0, 0, front);
		const topRight = cornerAt(1, 0, front);
		const bottomRight = cornerAt(1, 1, front);
		const bottomLeft = cornerAt(0, 1, front);
		return topLeft && topRight && bottomRight && bottomLeft
			? [topLeft, topRight, bottomRight, bottomLeft]
			: null;
	};
	const corners = readCorners();
	if (!corners) return null;
	const [topLeft, topRight, , bottomLeft] = corners;
	const front = topRight.clone().sub(topLeft).cross(topLeft.clone().sub(bottomLeft)).normalize();
	// Solidify repeats the same UV corners around the card. Select the ones on its outward face.
	return readCorners(front);
}
