# Adding desk objects and interactions

The visible setup comes from `static/models/desk-setup.glb`. The Three.js setup is in `src/lib/scene/createPortfolioScene.ts`. The object names it expects are in `src/lib/scene/deskModel.ts`, and the surfaces where HTML is drawn are measured in `src/lib/scene/screenSurfaces.ts`. Tooltip copy is in `src/lib/language/language.ts`, and its appearance is in `src/lib/desk/SceneTooltip.svelte`.

## Choose how to build a prop

The current export keeps the desk, laptop, and props in one scene. The laptop screen alignment depends on its named `Laptop_Screen` mesh. For new props, choose based on how you want to edit them:

- Add a prop to `desk-setup.glb` when it belongs to the permanent composition and you prefer arranging it in Blender. Give it a distinct top-level object or parent so its loose parts animate together.
- Use a separate GLB when you want to edit or replace a prop independently. Load it with `GLTFLoader`, add it under the loaded scene, and dispose its resources when the scene unmounts.
- Build it from Three.js geometry in code when it has a simple shape, such as a coaster or stack of boxes. Add the resulting group under the loaded scene.

Separate named roots are useful for hover, click, lift, and shadows regardless of which option you choose.

## Add an object

1. In Blender, add a top-level object or parent named `Notebook`, place it on the desk, and export `desk-setup.glb` again. Keep the names listed in `DESK_PART_NAMES` in `deskModel.ts`, because the scene looks up the existing objects by those names.
2. Add `notebook: 'Notebook'` to `DESK_PART_NAMES` and `notebook?: THREE.Object3D` to the `DeskParts` type. Then look it up in `findDeskParts` and return it as an optional part, as the printer and mug are:

   ```ts
   notebook: find(DESK_PART_NAMES.notebook),
   ```

   The scene then receives it as `parts.notebook` after the model loads.

3. Top-level objects already receive a staggered pop animation, and their meshes cast shadows. Child meshes pop with their parent. To change the timing, edit the `props` loop in `createPortfolioScene.ts`.

For a code-created mesh, make sure you dispose of its geometry and material with the scene. Meshes attached to `desk` are covered by `disposeModel(desk)`.

## Add hover and click behavior

The existing lamp is the simplest example to follow:

1. Add `'notebook'` to the `HoverTarget` union near the top of `createPortfolioScene.ts`.
2. Store the `Notebook` object beside the existing `lamp` variable. In `hitTarget`, test whether the nearest raycast hit is inside that object using `isWithin(hit.object, notebook)`. Do this before the laptop test. The existing screen-plane fallback is specifically for the laptop screen.
3. In `onPointerUp`, add a branch for `target === 'notebook'` and perform the click action. The `!dragged` guard keeps camera drags from triggering clicks.
4. In `src/lib/language/language.ts`, add English and Dutch tooltip text. In `src/lib/desk/SceneTooltip.svelte`, add a `case 'notebook'` that returns it. `onHoverChange` already controls its fade in and out.
5. Give the tooltip an anchor above the object. Use `new THREE.Box3().setFromObject(notebook)` to find its top, then add a branch for it in `placeTooltip`. If the object moves, recalculate its world position before projecting it with `tooltipPosition.project(camera)`.

## Add a hover lift

Register the object next to the other `addLift` calls after loading. Every part you list rises by the same amount:

```ts
addLift('notebook', PROP_LIFT, hoveredOnDesk('notebook'), notebook);
```

The render loop eases each lift toward its height and back, and stops repainting once every lift has settled. `PROP_LIFT` is in scene units; pass a different height if it looks wrong for the object's size. If the tooltip is attached to the object's top, add `liftOf('notebook')` to its anchor. Try the hover and click in both light and dark mode and at the laptop's focused camera angle, because nearby meshes can intercept the raycast.

## Edit the contact card

All three card faces use the markup in `src/lib/desk/ContactCard.svelte`. The wrapper in `src/routes/+page.svelte` sets the layout width with `w-[450px]`. Its height comes from the proportions of each mesh, so the card content can fill it with `w-full h-full`. The photo is `src/lib/assets/CV-Photo.png`, and the links come from `src/lib/portfolio/contact.ts`. Clicking the holder brings the front card forward, where its links become interactive.
