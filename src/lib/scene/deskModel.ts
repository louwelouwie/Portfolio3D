import * as THREE from 'three';

/**
 * Object names the scene looks up in static/models/desk-setup.glb.
 * Renaming an object in Blender means renaming it here too.
 */
export const DESK_PART_NAMES = {
	desk: 'Desk',
	laptop: 'Laptop_Base',
	laptopScreen: 'Laptop_Screen',
	phone: 'Phone_Base',
	phoneScreen: 'Phone_Screen',
	embedded: 'Embedded_Base',
	embeddedScreen: 'Embedded_Screen',
	lamp: 'Lamp_Base',
	lampBulb: 'Lamp_Bulb',
	headphone: 'Headphone',
	headphoneStand: 'HeadphoneStand',
	cardHolder: 'Cardholder_Base',
	frontCard: 'Card',
	// Optional: the scene works without these.
	printer: 'Printer_Base',
	printerPaper: 'Printer_Paper',
	mug: 'Mug_Base',
	coffeeFluid: 'Mug_Fluid'
} as const;

export type DeskParts = {
	desk: THREE.Object3D;
	laptop: THREE.Object3D;
	laptopScreen: THREE.Mesh;
	phone: THREE.Object3D;
	phoneScreen: THREE.Mesh;
	embedded: THREE.Object3D;
	embeddedScreen: THREE.Mesh;
	lamp: THREE.Object3D;
	lampBulb: THREE.Mesh;
	headphone: THREE.Object3D;
	headphoneStand: THREE.Object3D;
	cardHolder: THREE.Object3D;
	frontCard: THREE.Mesh;
	printer?: { base: THREE.Object3D; paper: THREE.Mesh };
	mug?: THREE.Object3D;
	coffeeFluid?: THREE.Object3D;
};

/** Find the scene's interactive parts in the loaded model, or return null if a required one is missing. */
export function findDeskParts(model: THREE.Object3D): DeskParts | null {
	const find = (name: string) => model.getObjectByName(name);
	const findMesh = (name: string) => {
		const object = find(name);
		return object instanceof THREE.Mesh ? object : undefined;
	};
	const desk = find(DESK_PART_NAMES.desk);
	const laptop = find(DESK_PART_NAMES.laptop);
	const laptopScreen = findMesh(DESK_PART_NAMES.laptopScreen);
	const phone = find(DESK_PART_NAMES.phone);
	const phoneScreen = findMesh(DESK_PART_NAMES.phoneScreen);
	const embedded = find(DESK_PART_NAMES.embedded);
	const embeddedScreen = findMesh(DESK_PART_NAMES.embeddedScreen);
	const lamp = find(DESK_PART_NAMES.lamp);
	const lampBulb = findMesh(DESK_PART_NAMES.lampBulb);
	const headphone = find(DESK_PART_NAMES.headphone);
	const headphoneStand = find(DESK_PART_NAMES.headphoneStand);
	const cardHolder = find(DESK_PART_NAMES.cardHolder);
	const frontCard = findMesh(DESK_PART_NAMES.frontCard);
	if (
		!desk ||
		!laptop ||
		!laptopScreen ||
		!phone ||
		!phoneScreen ||
		!embedded ||
		!embeddedScreen ||
		!lamp ||
		!lampBulb ||
		!headphone ||
		!headphoneStand ||
		!cardHolder ||
		!frontCard
	)
		return null;

	const printerBase = find(DESK_PART_NAMES.printer);
	// Blender exports split paper as Printer_Paper.001 and so on; the loader keeps that name in userData.
	const paper =
		printerBase?.getObjectByName(DESK_PART_NAMES.printerPaper) ??
		printerBase?.children.find((part) =>
			/^Printer_Paper\.\d+$/.test(part.userData.name ?? part.name)
		);
	const mug = find(DESK_PART_NAMES.mug);
	return {
		desk,
		laptop,
		laptopScreen,
		phone,
		phoneScreen,
		embedded,
		embeddedScreen,
		lamp,
		lampBulb,
		headphone,
		headphoneStand,
		cardHolder,
		frontCard,
		printer: printerBase && paper instanceof THREE.Mesh ? { base: printerBase, paper } : undefined,
		mug,
		coffeeFluid: mug?.getObjectByName(DESK_PART_NAMES.coffeeFluid)
	};
}

/** Free the GPU resources of every mesh in a model. */
export function disposeModel(model: THREE.Object3D) {
	const geometries = new Set<THREE.BufferGeometry>();
	const materials = new Set<THREE.Material>();
	const textures = new Set<THREE.Texture>();
	model.traverse((object) => {
		if (!(object instanceof THREE.Mesh)) return;
		geometries.add(object.geometry);
		for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
			materials.add(material);
			for (const value of Object.values(material)) {
				if (value instanceof THREE.Texture) textures.add(value);
			}
		}
	});
	for (const geometry of geometries) geometry.dispose();
	for (const material of materials) material.dispose();
	for (const texture of textures) texture.dispose();
}
