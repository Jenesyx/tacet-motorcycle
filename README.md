# TACET

**A cinematic 3D website for a fictional electric motorcycle that builds itself as you scroll.**

Owned and created by [Arta Bidkhori](https://artabidkhori.com).

![TACET hero: the motorcycle floating in parts behind the headline "Built in silence."](docs/hero.jpg)

## What it does

- **Hero:** the parts fly into place on load. The bike tilts toward the cursor while the background shifts the other way, and it eases back when the cursor leaves.
- **Build:** scrolling brings the battery, motor, wheels and body together, then the headlights switch on.
- **Ride:** the last scene takes you out onto a road at night.
- **Finish:** four finishes to try on the bike: Graphite, Chalk, Copper and Pine.
- **Reserve:** a form with checks and error messages. It is a demo and sends nothing.
- Optional sound, a phone layout, reduced motion support, and photos in place of the 3D scene when the browser has no WebGL.

## Run it

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Then open http://localhost:5181.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves the finished build locally |

Opening `index.html` directly from disk will not work. To publish, upload the contents of `dist/` to the root of a domain on any static host.

## Built with

[Three.js](https://threejs.org), [GSAP](https://gsap.com) with ScrollTrigger, [Lenis](https://github.com/darkroomengineering/lenis), [Vite](https://vite.dev), [Phosphor Icons](https://phosphoricons.com) and the Mona Sans typeface.

## Where things are

```text
index.html       page content
src/main.js      start-up and page behavior
src/film.js      scroll story and camera shots
src/scene/       bike, road, lights, finishes, cursor tilt
src/ui/          form, sound, text effects
src/style.css    all styling
public/          3D model and images
```

## Note

TACET is a fictional brand. The specifications are invented for this design concept.

## Credits

I am **Arta Bidkhori**, the owner and creator of this project.

Website: [artabidkhori.com](https://artabidkhori.com)
