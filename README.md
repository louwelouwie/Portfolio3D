# Chris Louwerse | 3D Portfolio

My software development portfolio is set on an interactive desk modeled in Blender. Open the laptop or phone to explore my projects, skills, background, and contact details.

**Live site: [chrislouwerse.dev](https://chrislouwerse.dev)**

![The portfolio desk with a laptop, phone, printer, lamp, and headphones](docs/screenshot.png)

## Explore the desk

- Drag the scene to look around, then click the laptop or phone to open its apps.
- Pick up the contact card or use the printer to view and download my CV.
- Click the lamp to change the lighting or the headphones to toggle sound. Use the language control to switch between English and Dutch.

Built with SvelteKit, TypeScript, Three.js, Tailwind CSS, and Blender.

## How it works

The home page renders the desk with Three.js. The laptop, phone, and embedded display screens are real pages (`/desktop`, `/phone`, `/game`) loaded in iframes. Each frame, the scene projects a screen mesh's corners to the viewport, and a CSS `matrix3d` transform maps the iframe onto them. The contact card is HTML placed the same way.

| Folder                                           | Contents                                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| [`src/routes/`](src/routes/)                     | The desk page and the pages shown on each device screen                      |
| [`src/lib/scene/`](src/lib/scene/)               | Three.js scene: model, screen surfaces, camera, animations, and sound        |
| [`src/lib/desk/`](src/lib/desk/)                 | Controls, tooltips, and contact card drawn over the desk                     |
| [`src/lib/desktop/`](src/lib/desktop/)           | Laptop desktop and phone home screen: icons and windows                      |
| [`src/lib/portfolio/`](src/lib/portfolio/)       | Portfolio content, links, and the About, Skills, Projects, and Contact pages |
| [`src/lib/language/`](src/lib/language/)         | English and Dutch interface text and the language setting                    |
| [`static/models/desk-setup.glb`](static/models/) | The desk model exported from Blender                                         |

## Documentation

- [Development guide](docs/development.md): run, check, edit, and deploy the site.
- [Adding desk objects and interactions](docs/scene-interactions.md): the Blender export and hover workflow.
