# Home

Interactive 3D home scene built with Vite, React, React Three Fiber, Drei, and Three.js.

The current app lives in `src/`. Older vanilla Three.js files remain under `js/` and `css/` for reference, but they are not loaded by the active Vite entry point.

## Run

```bash
npm install
npm run dev
```

Vite opens [Street 19](http://localhost:3000/) by default. The [standalone house](http://localhost:3000/?home), [café](http://localhost:3000/?coffee) and [office](http://localhost:3000/?studio) have their own links. Existing `?street` links still work, including [Street 19 at midnight](http://localhost:3000/?street&time=00:00).

### Seattle sky

Street 19 follows Seattle time by default. The app uses the device clock, applies Pacific daylight saving rules, and refreshes the sky every 30 seconds while visible. The observer is at 47.6062° N, 122.3321° W, at sea level. The road from Home toward the café points east and the marina is south. The miniature globe uses Home as the reference for lighting. In Free walk the horizon follows the resident, even after a full lap.

In **Controls**, choose a Seattle date and time to preview the sky or choose **Return to live**. The Sun and Moon readings use degrees above the horizon and clockwise from true north. In Planet, Street or Free walk, use **Find** to look toward the Sun, Moon or Polaris. Buildings and trees can block the view. Drag up in Free walk to look at the sky, zoom to see lunar details, and use Reset view to look ahead. Try the [June quarter Moon](http://localhost:3000/?street&date=2026-06-21&time=22:00&sky=moon) or the [winter Sun](http://localhost:3000/?street&date=2026-12-21&time=12:00&sky=sun).

[Astronomy Engine](https://github.com/cosinekitty/astronomy) calculates apparent positions locally. The [HYG catalog](https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT) supplies 5,070 bright stars and [NASA's CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) supplies the lunar map. See [sky credits](public/star-catalog.txt) for sources and licensing. The weather controls simulate sky conditions independently.

Hover over a star for its name, constellation and distance. Click or tap to see the catalog ID, apparent magnitude, spectral type and direction in Seattle. An unavailable distance or spectral type reads **Unknown**. Click an empty part of the sky or press Esc to dismiss the card. Try the bright dot in the center of the [Polaris preview](http://localhost:3000/?street&date=2026-01-03&time=00:00&sky=polaris). From orbit you can see stars below Seattle’s horizon.

### Kestrel 19

Choose [Shuttle](http://localhost:3000/?street&view=shuttle) to start on Launch Island. To get there by sea, board the boat with **E** at the marina or the beach house and choose **Launch Island**. From the [launch pier](http://localhost:3000/?street&view=launch), hold **W** to follow the blue guide lights onto the pad, then press **E** to board the shuttle. **Return & land** brings you back to Launch Island. If you boarded on foot, **Exit** returns you to the pad with the boat still moored.

Hold **W** to take off and fly forward, or choose **Launch** to hover over the pad. **A/D** turn left and right. **S** brakes and then reverses. Hold **Space** to climb or **Shift** to descend. Release the keys to hover. The on-screen buttons also support held input. Near Home the shuttle clears rooftops by 14 metres. **Return & land** takes the shortest route back to the pad, aligns the landing gear and touches down.

Press **C** to switch between the [cockpit](http://localhost:3000/?street&view=shuttle&cockpit) and the exterior view. Drag to look around, scroll or pinch to zoom, and use **Reset view** to face forward. The instrument panel shows the direction and distance to the current target, altitude, speed, attitude, landing gear and engine output.

**Guided tour** starts a 30-second circuit. Use its timeline to seek or change speed with the 1×, 2× and 4× control. Select a star to pause and inspect it. Press WASD or choose **Take over** during a tour or return to resume manual flight from that point. **Exit** returns you to the place you boarded.

### Spaceflight

Hold **Space** past 76 metres to leave the globe. In space, **W** travels straight ahead and **Space / Shift** move along the shuttle’s vertical axis. Press **N** or choose **Target** to cycle the navigation display between the dock, lunar landing site and Home without changing course. Follow the heading arrow and the climb or descent cue. Near either world the shuttle automatically levels out for surface flight.

Choose **Station**, **Moon** or **Home** to fly an assisted course from your current position. Change speed with **1× / 2× / 4×**. Use **Take over** or WASD to resume manual flight. The ship handles the final descent and clearance of the berth automatically.

Watch the speed and engine gauges during a transfer. The main engines accelerate the shuttle, then the ship coasts at constant speed with the engines off. Forward-facing jets slow it for arrival. The model isolates [inertia](https://science.nasa.gov/learn/basics-of-space-flight/chapter3-2/) on each straight leg by neglecting gravity between the waypoints. Manual flight uses assisted braking when you release the keys.

- At the [Meridian approach](http://localhost:3000/?street&view=station&approach), twelve linked modules rotate at five revolutions per minute. Press **C** for the cockpit and **E** to dock. The shuttle matches the port's roll, connects nose-first and settles upright while the habitat keeps spinning. When the bridge extends, press **E** to step out or choose **Undock** to resume free flight.
- To reach Meridian manually, hold **Space** at launch for about seven seconds, then hold **W** until the **Dock** prompt appears.
- On reaching the [Moon](http://localhost:3000/?street&view=moon), fly with WASD or choose **Orbit** for a continuous circuit. **Land on Moon** navigates to the marked near-side site. **Lift off** resumes lunar flight. **Home** flies back and lands on the original pad.

#### Saturn’s rings

Choose **Saturn** aboard the shuttle at home, at the Moon or at Meridian. The pilot clears nearby obstacles and flies a time-lapse to the [Saturn panorama](http://localhost:3000/?street&view=saturn). The marker shows playback progress. **Light to Earth** shows the approximate one-way signal time at your current distance. Pause, change playback speed or press **C** for the [cockpit](http://localhost:3000/?street&view=saturn&cockpit). The interplanetary leg stays on autopilot.

From the panorama choose **Ring pass** to cross above the F ring, A ring and Cassini Division, ending [over the B ring](http://localhost:3000/?street&view=saturn&rings). Use WASD, Space and Shift to take over during the flyby. The shuttle stays clear of the cloud tops and the ring plane. Choose **Wide view** above the B ring to watch Saturn recede through the cockpit window. Choose **Station** to return to docking range, **Moon** for lunar orbit or **Home** for the launchpad.

Open **Mission map** to move a blue marker across the rings. Compare the time for a piece of ice to orbit in the C and F rings. The animation plays one hour per second. Select **A** to locate the gaps occupied by Pan and Daphnis. The estimate assumes circular orbits with speed √(GM/r) using [JPL’s value of GM](https://ssd.jpl.nasa.gov/sats/phys_par/) and [published ring radii](https://pds-rings.seti.org/saturn/saturn_rings_table.html). The diagram omits perturbations by the moons and Saturn’s equatorial bulge.

The Earth–Saturn distance uses the two planets’ positions at departure on the chosen Seattle date. The distance stays fixed for the excursion. Saturn and the ring radii share one scale. The shuttle is enlarged and the approach direction, season and flight path are illustrative. The [NASA VTAD model](https://science.nasa.gov/resource/saturn-3d-model/) supplies the cloud and ring maps.

#### Classroom flight

Start with the [cockpit on approach](http://localhost:3000/?street&view=station&approach&cockpit). Open **Mission map** below the flight readout. The amber marker follows your distance from Earth. One lunar distance (LD) is the [average centre-to-centre Earth–Moon distance](https://science.nasa.gov/moon/facts/) of 384,400 km. Meridian is a fictional station at 2 LD, or 768,800 km from Earth. The chart shows distances from Earth. The bodies sit in different directions, so the course between the Moon and the station is longer than 1 LD.

- **Light travel** sends two [light signals](https://www.nist.gov/pml/owm/si-units-length) from Earth at the same instant. Predict the one-way delay at each destination and try the experiment. The signals arrive after 1.28 and 2.56 real seconds, even during accelerated flight.
- **Gravity** compares jumps with the same vertical takeoff speed of 2.4 m/s. On the [Moon walk](http://localhost:3000/?street&view=moon&explore), press **Space** to run the comparison with your astronaut. The calculation uses [surface gravity](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html), level ground and no drag.
- **Spin** shows how strongly a rotating floor would push inward on someone moving with it. Move the dot from the axis to the centre of a module, 26 m away. Try to find the radius where the push matches lunar weight. The [artificial gravity](https://ntrs.nasa.gov/api/citations/20205005149/downloads/Artificial%20Gravity%20Student%20Presentation.pptx.pdf#page=12) diagram uses the station’s normal five revolutions per minute. The central rooms stay still and visitors can float there.

Try [Earth from the lunar surface](http://localhost:3000/?street&view=moon&explore=earth) or [the observatory](http://localhost:3000/?street&view=station&deck=home). Switch **True sizes from deep space** on and off to compare the worlds at their natural angular sizes and with equal magnification. The telescope magnifies the entire view. On the Moon, **Surface view** or movement restores the walking camera. Earth disappears below the local horizon on the far side.

The street uses Seattle’s sky. The flight model fixes the positions of Earth, the Moon and Meridian for repeatable trips and shortens travel time. Nearby terrain and docking hardware are enlarged for exploration. Local guidance uses metres, and **SIM** labels describe the miniature flight model. Orbital guidance uses LD and the corresponding kilometres. These are educational journeys with assisted steering and braking. They do not predict spacecraft trajectories.

The lunar surface combines [NASA LROC imagery and LOLA elevation data](https://science.nasa.gov/svs/cgi-moon-kit/) with a level landing site, enhanced relief, scattered rock and footprints. Earth uses historical daytime and city-light composites. See the [surface credits](public/surfaces/credits.txt).

#### Exploring the Moon and station

After docking or landing, press **E** to step out. **WASD** also starts a walk directly. Drag to turn, scroll to zoom and press **C** to switch between first and third person. Press **E** near the parked shuttle to board, or **Esc** to return from anywhere.

- [Moon walk](http://localhost:3000/?street&view=moon&explore) starts beside the landing lights. **WASD** moves the astronaut in short, bouncing steps. Hold **Shift** for longer bounds. Release the movement keys to settle on the next footfall. Press **Space** or tap **Jump** for a higher jump that lasts about three seconds on level ground. The arrow and distance point back to the shuttle. Choose **Face shuttle** to line up the return walk.
- [Meridian berth](http://localhost:3000/?street&view=station&explore) starts beside the shuttle at Berth 19. Hold **W** across the transfer bridge and press **E** at the airlock to enter the [arrivals hall](http://localhost:3000/?street&view=station&explore=inside). **Shift** speeds up walking outside.
- Inside Meridian, **WASD** steers horizontally, **Space** rises and **Shift** descends. On touchscreens hold **↑** or **↓** alongside a direction. Release to coast briefly and hover at your new height. Follow the aisle to the lift and press **E**.
- Compare the two globe exhibits in the arrivals hall. Each centimetre represents 100 km on both globes. The wall displays show eight studies of the Earth and Moon using the same historical maps as the flight.
- In the [observation lounge](http://localhost:3000/?street&view=station&explore=lounge), glide over the seats to the windows or choose **Home view** or **Moon view**. Float over the compass and press **E** for the lift back to arrivals.
- The docked shuttle’s **Observation deck** button opens the [panorama](http://localhost:3000/?street&view=station&deck=moon). Choose **Earth view** or **Moon view**, then **Telescope** to inspect that world. Use a movement key to float in first person or choose **Float on deck** for third person.

#### Spacewalking outside Meridian

Press **X** or choose **Spacewalk** while docked or inside Meridian to put on the thruster suit and exit beside the shuttle. From the berth, press **Space** to lift off where you stand. The [spacewalk preview](http://localhost:3000/?street&view=station&explore=eva) starts farther out, facing the ring and the Moon.

Steer with **WASD**, rise with **Space** and descend with **Shift**. Fly clear of the wing and past the edge of the deck before descending beneath it. Drag to orbit the astronaut or press **C** for the view from the helmet. The suit coasts briefly after each push and slows near the shuttle. Its range is 125 metres from the station center.

Choose **Face airlock** to look toward the doors. Follow the distance and vertical cue, steering around any obstacles. Press **E** at the doors to enter, near the shuttle to board or low over a clear section of deck to resume walking. **Esc** returns directly to the shuttle.

### Little planet

The [local homepage](http://localhost:3000/) starts in **Planet**. Drag to turn the world, pinch or scroll to zoom, or use the arrow keys and +/−. In **Controls**, drag **Planet perspective** to adjust the apparent size of the buildings against the globe. **Street** frames the road near home. Select a building on the globe or in the dock to explore it. The [street camera](http://localhost:3000/?street&view=street) and [gym camera](http://localhost:3000/?street&view=gym) also have direct links.

Start **Free walk** from Planet, Street or a selected building with **WASD**. Drag to look around, scroll to zoom, press **V** or tap the eye to switch between first and third person, and hold **Shift** for a faster pace. On a touchscreen, hold the direction buttons. **Esc** or **Exit** ends the outing.

Choose **Drive** for a nearby car or [start on foot beside a McLaren](http://localhost:3000/?street&view=drive&outside&time=14:00). Press **F** beside any of the five street cars or the car in the driveway. Press **F** again to brake, park and step out. Cars stay where you leave them until you reload the page.

- **W** accelerates, **A** and **D** steer, and **S** brakes. Keep holding **S** to reverse. Hold **Space** for the handbrake.
- **V** switches between the chase camera and the driver's seat. Drag to look around, scroll to zoom, or hold **C** to check behind you.
- **H** sounds the horn. Headlights come on at night and **L** switches them manually. Tap the speedometer to change between mph and km/h.

Try the [McLaren at night](http://localhost:3000/?street&view=drive&time=19:00&date=2026-12-30), the [Porsche 911](http://localhost:3000/?street&view=drive&car=carrera&time=14:00) or [pull out of the driveway](http://localhost:3000/?street&view=drive&car=home&time=14:00). The road loops past all four buildings. Use the minimap to spot parked cars ahead.

From the [front walk at home](http://localhost:3000/?street&view=home&outside&time=14:00), hold **W** to enter. At the front mat, move left with **A** to line up with the stairs. Climb with **W**, go left across the landing with **A**, then use **S** to go up the second flight. **D** takes you across the loft toward the telescope. The second floor also opens onto the balcony. Moving furniture in Arrange changes where the resident can walk.

From across the street, hold **W** to enter [Chapter 19](http://localhost:3000/?street&view=cafe&outside&time=00:00), [Studio 19](http://localhost:3000/?street&view=office&outside&time=14:00) or [Gym 19](http://localhost:3000/?street&view=gym&outside&time=16:00). At the office, go right around the robotics bench to reach the workstations. At each entrance, **E** starts the optional coffee, work or exercise routine. **Esc** or **Back to free walk** returns you to the spot where you started the routine.

**Home**, **Café**, **Gym** and **Office** show the finished building by default. Choose **Inside** to see a cutaway, then **Exterior** to close it. Each building remembers that view until you reload. **Arrange** temporarily opens the room. You can link straight to the [office interior](http://localhost:3000/?street&view=office&inside&time=14:00) or the [café exterior at night](http://localhost:3000/?street&view=cafe&time=20:00).

In **Controls**, turn off **Show façades and shop roofs** to open all four buildings. **Show house roof** controls the townhouse roof separately. The visible façades have solid glazing and walkable openings. At the waterfront, try the [covered boat slip](http://localhost:3000/?street&view=marina&time=14:00) or [beach house terrace](http://localhost:3000/?street&view=beach&time=14:00).

From the Planet or Street starting position, walk forward to pass the café, office, gym and home again. The buildings in `src/street/addresses.js` sit a quarter turn apart, about 82 m between crossings. The walking counter shows the distance to the next stop in your direction. Walking takes about 50 seconds per block, or 32 seconds with Shift held.

Walk across the lawns and through the trees to either coast. The resident wades in the shallows, swims in deeper water and stands up when you reach land. You can also step off the end of a pier, then swim back to climb out. The beach, pavilion, boathouse pontoons and rocky shore around the launch pad are open to explore.

Try [swimming off the beach](http://localhost:3000/?street&view=swim&time=14:00) or [start underwater](http://localhost:3000/?street&view=swim&dive&time=14:00). **WASD** steers, **Shift** speeds up, **C** dives and **Space** brings you back up. The depth limit is 6 m or less over shallow ground. A full breath lasts up to 24 seconds. The resident automatically surfaces with some air in reserve.

**Marina** starts on the side dock inside the boathouse. You can also get there from **Free walk** at Home by holding D to cross the street and continuing down the boardwalk. Press E beside the boat to board. W takes you straight out of the covered slip, S brakes and reverses, and A/D steer once you clear the pier. Drag to look around and use Reset view to face the bow again. Once clear of the slip, press **F** to stop and swim from the boat. Return to the hull at the surface and press **E** to climb back aboard.

Choose **Private island**, **Launch Island**, **AI lab**, **Café pier** or **Marina** to travel by autopilot. WASD or **Take wheel** hands control back to you. Press E near a dock to pull in and step ashore, or let autopilot do both. Walk up the island pier to the beach or follow the café boardwalk to the street. The boat stays at the last dock during that walk. Exit ends the outing and resets the boat to the marina.

**[Tideline AI Lab](http://localhost:3000/?street&view=lab&time=14:00)** stands over the water on a timber boardwalk about 20 m along the street from the café toward the office. Hold **W** from the boardwalk to walk through the automatic doors. Press **E** at the [centre desk](http://localhost:3000/?street&view=lab&room=desk&time=14:00) to sit down.

- Label four synthetic camera images using **1** for a disc and **2** for a block. **Backspace** undoes the last label. Press **E** to train a logistic classifier in your browser. It scores each epoch against 24 separate images.
- Press **E** again to let the robot sort four parts using the model’s predictions. **V** switches camera views. Try **R** for another batch and see what changes when you give the model a wrong label.
- **Esc** stands up and keeps the experiment until you exit the outing. Upstairs, **E** changes the [meeting room whiteboard](http://localhost:3000/?street&view=lab&room=meeting&time=14:00). On the [roof garden](http://localhost:3000/?street&view=lab&room=roof&time=14:00), **E** launches the survey drone.

At the [private island jetty](http://localhost:3000/?street&view=island), walk forward to the sign. The loungers and parasol are on your left. To reach the [beach house](http://localhost:3000/?street&view=beach&time=14:00), take the path to the right with **D** and walk forward with **W** onto the veranda. The [ground floor](http://localhost:3000/?street&view=beach&room=living&time=14:00) has an open galley, dining nook and living area. Press **D** to reach the garden-side stair, then **W** to climb to the [first-floor suite](http://localhost:3000/?street&view=beach&room=suite&time=14:00). From the landing, walk left with **A** and back toward the sea with **S** to reach the [terrace telescope](http://localhost:3000/?street&view=beach&room=scope&time=16:00). These are the house’s only two levels.

**Walk loop** follows the resident around a closed sidewalk of about 326.7 metres. Use **Planet view** to watch from orbit, **Follow** to return, or the distance slider to seek. The speed control cycles through 1×, 2×, 4× and 8×. The resident keeps walking until you pause, exit or take over with WASD. The same four buildings stay mounted throughout each circuit.

The orbit map in `src/street/planet.js` has a 52 m radius. The road curves continuously through the neighborhood. Each building in `src/street/buildingLots.js` stands upright relative to its own spot on the sphere, with the entrance path anchored to the edge of the sidewalk. Street and walking views keep the same addresses and use a gentler curve. In `src/street/streetScale.js` the default walking camera height of 2.74 m and a target horizon of ten house heights (96.5 m) give a street radius of 1,700 m. At the loop boundary the camera and visible buildings move together to keep the road continuous.

Run `node --test scripts/planet*.test.mjs` for the geometry and walking tests.

Production build:

```bash
npm run build
npm run preview
```

## What The App Does

- Renders a two-story cutaway house with interior furniture and exterior yard elements.
- Uses time-based day/night lighting.
- Shows rain or snow during night mode.
- Plays a random video texture on the roof.
- Loads compressed GLB assets for the car and outdoor gym.
- Provides a viewer toolbar with reset view, grid toggle, and GLB export.
- Provides clickable interactive objects:
  - TV shows the Messi poster and plays audio.
  - Pillow shows the Steve Jobs poster and plays one of six Jobs clips at random on each click (files in `public/celebrities/jobs/`, named by each clip's opening words; music credits in `public/celebrities/credits.html`).
  - Backyard lamp post (kitchen side) shows the Dwight Schrute poster on the back wall above the kitchen — mirrored on the roof like the other portraits — and plays one of five Dwight clips at random on each click (files in `public/celebrities/dwight/`, named by each clip's signature line; the clips carry dramatic music beds mixed ~7 dB below the voice, same treatment as the Jobs clips; credits in `public/celebrities/credits.html`). The visible lamp posts are instanced, so a transparent, non-exported hit region (`LampPostHotspot`) carries the interaction, the same pattern as the pillow.
  - MacBook shows the Elon Musk poster and plays audio.
  - Open book and the downstairs bookshelf play Jeff Bezos audio; his poster forms on the downstairs right wall beside the bookshelf.
  - Chess set shows the Magnus Carlsen poster on the upstairs back wall and plays one of four Carlsen clips at random on each click (files in `public/celebrities/carlsen/`, named by each clip's opening words; credits in `public/celebrities/credits.html`).
  - Outdoor gym dumbbells play Henry Poston's "Earn your potential" monologue on each click, audio only with no portrait (file in `public/celebrities/dumbbells/`, named by its opening words; credits in `public/celebrities/credits.html`). The click is on the dumbbell-rack model itself (`PersonalProps`), after a fix that moved it off the transparent hit region that used to cover the whole gym.
  - Outdoor gym pull-up bar plays Erling Haaland's self-talk on fatigue on each click, audio only with no portrait (file in `public/celebrities/pullup/`, named by its opening words; credits in `public/celebrities/credits.html`). The click is on the gym group itself, the same pattern as the dumbbell rack.
  - Punching bag shows the Muhammad Ali poster and plays audio.
- Runs development-only controls through Leva.

## Current Source Structure

```text
src/
  App.jsx                         # Canvas, lighting, controls, settings, scene shell
  main.jsx                        # React entry point
  components/
    House.jsx                     # Main scene composition
    Structure.jsx                 # Foundation, walls, floors, roof
    Furniture.jsx                 # Interior furniture and poster mounts
    InteractiveElements.jsx       # Door and shared scene interactions
    weather/WeatherSystem.jsx     # Sky, rain, snow
    outside/                      # Compound, balcony, car, gym, mail/newspaper animations
    ground-floor/                 # Kitchen, living room, entertainment components
    upper-floor/                  # Bedroom, office, seating, fitness, decorations
    interactive/                  # Posters and door
    ui/                           # Development/debug UI components
  config/
    groundFloorCoordinates.js
    upperFloorCoordinates.js
    outsideCoordinates.js
    interactiveFeatures.js
    timeBasedSettings.js
    roofVideos.js
  hooks/
    useInteractiveAudio.js        # Shared audio/poster interaction behavior
  utils/
    mediaManager.js               # Ensures one audio/poster interaction at a time
```

## Development Notes

- `src/config/` is the preferred place to adjust positions, dimensions, feature assets, and time windows.
- The viewer toolbar is available in development and production.
- Development mode also shows the grid by default, Leva settings panel, and coordinate explorer.
- Production mode hides the Leva development controls.
- Ambient spatial audio is still disabled in `src/App.jsx`; add files to `public/sounds/` before enabling it.
- `dist/` is generated by `npm run build`.

## Meshy Furniture

The sofa, corner bookshelf, bed, two accent chairs, and two plants load textured Meshy GLBs. The chair and plant reuse cached geometry and textures across instances. Their placement, fitted dimensions, rotation, and floor offset live in `LIVING_ROOM` in `src/config/groundFloorCoordinates.js`. Upper-floor model placement is in `src/config/upperFloorCoordinates.js`. All use `src/components/FittedModel.jsx`, which preserves the cached assets, enables shadows, and keeps them in the house GLB export.

### Local SimReady library

With `npm run dev` running, open [the model library](http://localhost:3000/library/) to filter by room, rotate a model or visit its scene. This viewer runs only on the development server. The street loads locally optimized models from [public/models/simready](public/models/simready/). The [catalog](public/models/simready/catalog.json) lists the individual props and their dimensions in metres before room fitting. The six pastries share one file and use [the café menu](src/cafe/bakery.js) for their labels.

The [source credits](public/models/simready/credits.txt) identify the pinned originals. Keep source GLBs in `artifacts/simready/glb/` outside the deployed assets. The local cache also includes the supplier index in `artifacts/simready/manifest.jsonl`. Rebuild with `node scripts/bake-simready.mjs` and `node scripts/bake-bakery.mjs`. Each script also accepts another source directory as its first argument. The library previews in `library/thumbs/` come from the same revision. Run `node --test scripts/simready.test.mjs scripts/bakery.test.mjs` to validate the output.

| Asset | File | Triangles | Download size | Total Meshy credits |
| --- | --- | ---: | ---: | ---: |
| Sofa | `public/models/sofa/sofa.glb` | 9,224 | 3.1 MB | 35 |
| Bookshelf (empty cabinet) | `public/models/bookshelf/bookshelf.glb` | 573 | 34 KB | 30 |
| Bed | `public/models/bed/bed.glb` | 9,791 | 4.2 MB | 30 |
| Accent chair (used twice) | `public/models/chair/chair.glb` | 5,512 | 4.2 MB | 30 |
| Plant (used twice) | `public/models/plant/plant.glb` | 4,087 | 3.2 MB | 30 |

The cabinet retains its original outer frame with the built-in placeholder books removed. The four shelf surfaces are 0.126, 0.524, 0.945 and 1.360 metres above the base. The titles and dimensions live in `src/components/ground-floor/living-room/shelfBooks.js`, with matching spine artwork in `public/models/bookshelf/spines.svg`. Open `?view=books&row=all` to inspect the cabinet.

Select a book to reveal its entry from `readingNotes.js` on the back wall. Select another spine to change the note or tap the note or selected book to return to your previous view. The wooden frame keeps its existing audio interaction.

The sofa was remeshed from 315,628 triangles. The bookshelf targeted 10,000 triangles during initial generation. Embedded data maps are at most 1,024 pixels. Bed and chair color maps retain 2,048 pixels and linear minification to avoid bleeding between their dense UV islands; the other color maps are 1,024 pixels. Base colors use JPEG and data maps use PNG. The texture step verifies that non-image buffers remain byte-for-byte unchanged.

Task IDs, actual costs, source locations, and packing settings are recorded in `artifacts/{sofa,bookshelf,bed,chair,plant}/generation.json`. The latest three assets consumed 90 credits total. The in-scene screenshot and export measurements are under `artifacts/furniture/`. Source GLBs and raw Meshy task history are preserved in the ignored `.meshy/` directory, outside the public asset directory.

To optimize another embedded PNG/JPEG GLB locally on macOS, using a new output filename:

```bash
node scripts/optimize-glb-textures.mjs source.glb output.glb 1024
```

## Legacy Code

The old vanilla Three.js implementation is still present in:

```text
js/
css/
```

Those files include earlier GLB export and DOM-based control code. They are retained as migration reference only. Any new feature work should target `src/` unless the feature is being deliberately ported from the legacy implementation.

## Rendering and loading

### Street and flight

In Street 19, Auto measures the moving camera and active character animation. On foot it first adjusts the moving image while keeping the shadow map intact. After about 0.65 seconds at rest the renderer resolves fine detail up to a pixel ratio of 2. The target budgets are 2.7 million pixels in motion, 3.2 million at rest in flight and 4.4 million at rest on the street, with a floor of one pixel per CSS pixel. Manual Low keeps a pixel ratio of 1. Add `&stats` to a preview link for live frame time, draw calls, triangles and pixel ratio. Water and stationary scenes may render at a reduced rate or on demand.

Direct Moon, station and Saturn links defer the neighborhood’s models and textures until a return trip or an approach to Earth. A distant Moon shares the sky’s 1K image. Telescope zoom requests the full colour and slope maps. A lunar course or a manual approach adds heights, dust, rocks and footprints. Only a Saturn visit loads its two maps. The renderer shifts the origin with the shuttle at interplanetary distances to keep nearby surfaces stable. A street visit keeps the buildings together. The camera, orbital lighting, suit animation, docking, collision checks and classroom experiments all run locally. Hosting needs only the production files from `npm run build`.

The packed files in `public` are ready to use. To rebuild them after replacing artwork, run the relevant command from the repository root.

- `node scripts/pack-flight-rig.mjs` keeps the 24 joints and the exact shoe contact samples from the resident rig for the pressure suit. The station interior and street characters still use the full mesh.
- `node scripts/pack-street-models.mjs` builds Meshopt and WebP delivery copies of the 28 models in `src/shared/streetModels.js`. The originals stay in the library. The test in `scripts/packed-props.test.mjs` decodes the copies and checks geometry and texture dimensions.
- `node scripts/bake-surface-library.mjs` requires the source imagery in `artifacts/habitat-maps`, `artifacts/lunar-lro` and `artifacts/earth-orbit`. It packs the material atlas, reflection environment and relative terrain heights for browser use.
- `node scripts/bake-lunar-print.mjs` projects the packed day and lunar maps into three framed prints for the loft and beach house.
- `node scripts/bake-gallery.mjs` renders eight wall studies for Meridian from the packed Earth and Moon maps.
- `node scripts/bake-saturn.mjs` reads the [NASA glTF](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/s/Saturn_1_120536.glb) at `artifacts/saturn/Saturn_1_120536.glb` and writes the cloud map and radial ring profile.

Run `node --test scripts/*.test.mjs` to check the full world, including cockpit clearance, movement between rooms, orbital scales and the classroom demonstrations.

### Standalone house

Auto quality starts at High, caps DPR at 1.5, and steps down after sustained rendering below 40 fps. Loading warmup, hidden tabs and long pauses are excluded; cooldowns prevent rapid changes. Medium removes SSAO and interior shadows; Low also removes bloom and the effect composer and caps DPR at 1. Manual presets override Auto. Development-only frame/draw-call counters appear at the bottom left.

Daylight uses a neutral warm key and soft fill, with modest AO and explicit ACES tone mapping. Nighttime uses one shadow-casting interior key and three unshadowed fills. Tiny decorative meshes skip shadows. Static repetitions (lamp parts, lawn stripes, desk/table/stool legs, caster wheels) are merged by material into ordinary exportable meshes.

The structure renders while a separate furniture boundary loads; car and gym have their own loading boundaries. Export stays disabled until every group is committed and the car spawn animation completes. Asset failures retain the rest of the scene with a reload message. The roof video pauses on hidden tabs and disposes its media/texture on unmount; the canvas also suspends hidden-tab rendering. Weather motion uses elapsed time rather than frame count.

The imported bed includes its visible pillows. A transparent, non-exported hit region preserves the Jobs audio interaction without drawing a duplicate pillow.

Validation: `node --test scripts/render-quality.test.mjs`; `npm run build`; and `node scripts/inspect-house-export.mjs /absolute/path/to/export.glb`. Export bounds and before/after local rendering samples live in `artifacts/optimization/`. The reset-camera, 664 × 928, DPR 1 samples showed approximately 20% fewer daytime draw calls and 13% fewer nighttime calls. These are local frame measurements, not GPU timings or a cross-device benchmark.

Packing a bed/chair with the same settings (choose a new output filename):

```sh
node scripts/optimize-glb-textures.mjs source.glb output.glb 1024 2048 linear
```

### Clean furniture finish

The bed, accent chairs, sofa, and bookshelf use smooth vertex colors baked from
Meshy's original albedo. Interior UV sampling and eight edge-aware smoothing
passes retain broad fabric/wood/book colors while removing fine speckling.
Noisy normal and reflectance maps are replaced with a matte finish. Mesh positions,
indices, normals, UVs, and transforms are preserved; unused texture payloads are
removed. The standard glTF vertex colors also survive GLB export.

Rebuild with `node scripts/clean-furniture-textures.mjs source.glb output.glb`
(`sharp` is a development dependency). Original local assets are backed up in
`.meshy/texture-originals/`. This intentionally favors a clean stylized finish
over fine fabric weave and wood grain.

The same vertex-color finish is applied to the potted plants. Exterior car and gym
assets retain their authored color/alpha textures, with softer normal detail,
mipmapped filtering, and calmer opaque reflections (rebuild via
`scripts/soften-model-materials.mjs`). Other opaque, untextured props receive a
minimum roughness of 0.65; glass, artwork, and emissive media stay distinct.
The desk has rounded desktop/monitor edges, a hinged laptop with keyboard and
trackpad, a lower monitor pedestal, and a five-spoke chair base. Post-processing
uses four MSAA samples to reduce jagged silhouettes.

### Meshy office furniture

The upstairs desk and office chair now load separate Meshy GLBs, fitted to
1.5 × 0.775 × 0.8 m and 0.58 × 0.98 × 0.6 m respectively. The laptop and monitor
remain independent, with the existing laptop audio interaction. Both assets use
the same smooth vertex-color finish as the other furniture and local
`scripts/simplify-colored-model.mjs` simplification to 12,000 triangles each.

Models: `public/models/office-desk/office-desk.glb` and
`public/models/office-chair/office-chair.glb`. Task lineage, project folders,
actual charges, and final asset sizes are recorded in
`artifacts/office-desk/generation.json` and `artifacts/office-chair/generation.json`.
Meshy charged 20 preview + 10 refine credits per object, 60 credits total.
Source models and rendered previews remain in the recorded `.meshy` projects.

### Matching interactive portraits

The celebrity portraits use real vector paths in `public/celebrities/gallery/`,
with charcoal artwork and transparent backgrounds.
`scripts/build-portrait-gallery.mjs` rebuilds them from the original illustrations
and the generated Musk stencil. It removes pale checkerboard pixels before tracing
and isolated scan debris from the Bezos artwork; original assets remain available.

Portraits appear only when the corresponding audio interaction is active. A shared
poster component handles both same-event and separate play/end events, including
Bezos. SVG outlines draw themselves directly onto the wall, followed by the filled
artwork, without frames or labels. They fade away when audio stops and retrace on
replay. Upstairs portraits share a hanging height. Runtime-only portraits remain
excluded from GLB export.

Bezos activates from the downstairs bookshelf (the open book upstairs also plays
him) and appears on the adjacent right wall. Magnus Carlsen activates from the
upstairs chess set and appears on the back wall, with four clips in his own voice
cut from interview excerpts. Einstein activates from the upstairs digital clock
and appears to its right; his is an archival speech recording. Sources, authors,
licenses and conversion details are available at
`public/celebrities/credits.html`, linked from the scene toolbar.

### Lofi resident

A Meshy character now follows a repeatable walking circuit through both floors,
with a slower pace on the stairs and a Pause/Resume control. The runtime character
is excluded from the static house GLB export. Route waypoints are in
`src/components/character/residentRoute.js`; the independent skeleton and walking
mixer are in `LofiResident.jsx`. The initial version uses the bundled walking cycle
on the stairs; it does not yet include per-foot stair IK, sitting, reading or pull-ups.

Asset: `public/models/lofi-resident/walking.glb`. Task lineage and actual charges
(35 credits total) are recorded in `artifacts/lofi-resident/generation.json`.
The textured source was locally reduced from 416,010 to 33,280 triangles before
rigging, preserving its UVs. Regenerate neither model nor rig for future animations;
reuse the rigging task recorded in that file.

The active resident is now the selected cream/olive character with a buzz cut and
rust headphones. V2 assets live in `public/models/lofi-resident-v2/`; the original
resident is retained as a backup. V2 task IDs and the confirmed 38-credit cost are
in `artifacts/lofi-resident-v2/generation.json`.

The controller accelerates and decelerates, slows for corners, matches gait timing
to measured stride length, and blends into a standing idle at stops. Pausing on
stairs is deferred until the landing. Short automatic breaks happen at open route
points. Reduced-motion preference starts the resident at rest. Idle animation is
stored without a duplicate character mesh (124 KB). Per-foot stair IK and furniture
activities are still not implemented.

### Resident activity routine

The buzzcut resident now cycles through upstairs desk work, laptop pickup, a stairway trip,
sofa laptop/TV time, and returning the laptop to the desk. The bottom-left activity selector
jumps to Desk, Walk, or Sofa + TV; Pause freezes the character and TV landscape. Reduced
motion starts paused. These shortcuts deliberately jump to a preview; normal playback uses
the continuous route.

`residentRoutine.js` owns the activity timeline and prop ownership. `ResidentContext` shares
its current sample with the desk laptop, cable connector and TV. The TV faces the sofa and
plays a locally drawn, silent landscape; clicking it still controls the existing Messi audio.
The Meshy seated clip is animation-only (~301 KB), sharing the existing character mesh.
Two-bone IK adjusts wrists to the keyboard/carry/lap positions, seated feet to the floor,
and feet above stair treads. Sitting/standing blends the idle and seated clips. This is a
scripted animation system, not physics navigation or full motion-captured object handling;
pickup/release and stair contacts remain approximations.

Meshy animation task: `01a13781-1718-77ad-b986-13e8b25f29e3`, action 33,
3 consumed credits; reused rig `01a1377a-5444-739b-bef9-291b612c25e4`.
Project: `.meshy/20261013_155149_lofi-buzzcut_01a13776`.
Asset: `public/models/lofi-resident-v2/seated.glb`.
Validation: `node --test scripts/resident-*.test.mjs` and `npm run build`.

### Staircase-first character pass (active)

The broader routine is now parked in `RoutineResident.jsx`. `LofiResident` runs only the
staircase study: controlled ascent or descent, stopping on the landing. Replay and direction
selection reset the study; they do not represent in-world turns. Focus stairs provides a close
camera, and the inspection slider pauses on any point of the movement.

`config/staircase.js` supplies both visible treads and foot-contact surfaces. The first tread
was raised to the ground surface rather than remaining buried in it. The final tread contact
allows for the upper floor's overhang. `stairMotion.js` uses a deliberate step-to gait, keeping
one shoe fixed while the other lifts, moves across the riser, and lands. Pelvis height follows
the weight transfer. `stairRig.js` stabilizes lower boot skin weights and measures each shoe's
sole/ankle offset independently; geometry is cloned, so cached model assets remain untouched.

Validation: `node --test scripts/stair-*.test.mjs`. The rig test loads the actual character,
samples both directions at 60 ms intervals, checks ankle reach and all deformed mesh vertices
against staircase surfaces. This is sampled geometric validation, not a general physics or
collision system. The current gait intentionally places both feet on each tread before moving
on; free roaming and furniture activities remain disabled until this movement is approved.
No additional Meshy generation or credits were used for this pass.

### Static resident placements (current)

The resident now stays still. Choose one of five activity spots using the
location selector. Selection fades the character out, applies a frozen pose, and fades him
back in; reduced-motion preferences make the switch instant. Focus frames the selected
placement, and Hide/Show controls visibility. There is no automatic routine, navigation,
stair climbing, laptop carrying, or ongoing skeletal animation. The laptop stays on the desk;
the TV's silent landscape remains active while the visible resident sits on the sofa.

The sofa pose has its own seat height and forward offset to clear the cushions. Poses use
matching Meshy character/idle/seated assets. Previous movement implementations are parked in `RoutineResident.jsx` and
`StairResident.jsx`, neither mounted by House.

### Expanded still placements

The location selector includes sofa, desk, cooking at the stove, choosing a book at the
bookshelf, and the outdoor pull-up station. All are frozen poses with a fade between them.
The sofa uses a reclined spine pose, higher seat contact, and forward feet. Standing activities
have individual world-space hand targets; cooking adds a pan, food, and a wooden utensil only
while that placement is visible. The pull-up station's longest dimension is now 2 m to fit
the resident, and he faces its bar rather than the side of the frame.

The active model is `public/models/lofi-resident-v3/resident.glb`: a fresh buzzcut character
with a cream crewneck, olive trousers, complete head/neck, and no headphones. V3 has its own
Meshy rig and matching idle/seated clips. Its 44,214-triangle mesh and authored skin weights
are preserved; neither the retired headset-removal script nor V2 leg repairs run on it.
The sofa anchor is adjusted to fit the new proportions. Before measuring standing floor
contact, updateMatrixWorld refreshes the skinned mesh bind inverse after relocation.

The runtime model is about 4.2 MB; animation-only files avoid loading duplicate meshes/textures.
`artifacts/lofi-resident-v3/generation.json` records the reference, project, four task IDs,
and actual 41-credit total. Original generated assets are retained in that artifact folder.
`node --test scripts/resident-v3.test.mjs scripts/resident-clips.test.mjs scripts/resident-ik.test.mjs`
checks the actual replacement's head geometry, clip binding, and IK. The five spots were
also visually checked in the local app. The older headset-removal experiment is retired.

Pose refinement: the sofa's overall height is now 0.78 m, giving a seat around 0.55 m
world Y (floor Y 0.1). The resident uses separate foot targets and a lumbar/mid-spine
recline. Wrist rotations remain authored instead of being forced onto one global axis;
arm bend targets differ by activity. The Focus camera for the sofa is inside the room
to avoid the front door blocking the view. The Meshy rig has no individual finger bones,
so hand grips remain an acknowledged limitation of cooking and gym poses.

### Selected option 1 — single-pose review (current)

The user restarted character design and selected the cream rolled-sleeve shirt / olive
trousers concept. `LofiResident.jsx` now mounts `BookReachResident.jsx`; the previous five
placements remain parked in `PlacedResident.jsx`. Only Character and Bookshelf reach are
available for now. Reach for book / Lower arm moves one arm over 0.9 seconds, or instantly
with reduced motion. Both feet and the opposite arm stay in their authored neutral stance.
The arm is restored from a captured bone pose before IK on every update, preventing mixer
cache behavior from leaving residual arm rotations after lowering it.

Model and matching standing source: `public/models/lofi-resident-v4/`. The selected image,
generation trail and actual 38-credit charge are in `artifacts/lofi-resident-v4/`.
This is an initial reach review, not a completed finger grip or book pickup. Tea, couch,
desk, cross-legged reading and dips await individual pose review.
Validation: `node --test scripts/resident-v4.test.mjs` and `npm run build`.

The generated idle clip is retained as a source but is not used at runtime: its bent-knee
stance was rejected during review. The active character starts from its unmodified bind
pose with locally authored relaxed arms, then layers the bookshelf reach.

### Selected character: three seated activities

Resident view now includes Desk chair, Downstairs sofa, and Upstairs reading seat.
`seatedPoses.js` places the pelvis against measured seat heights and solves each arm and
leg from the V4 bind pose. Reading uses an ankle-over-knee pose in the existing upstairs
lounge chair, with the open book held above the lap and the head inclined toward it.
The table copy of the interactive book hides during reading and returns when the resident
is hidden or changes location. The downstairs sofa activates the existing silent TV scene.

Foot support measurements include toe-weighted sole vertices; the old ankle-only filter
missed the bottom of the V4 shoes. `resident-seating.test.mjs` loads the actual rig and
checks all three poses for reachable planted feet and floor penetration. No new Meshy
assets or credits were required for these poses.

## Production hosting

The site at `https://www.karankan19.com` is hosted by AWS Amplify, app `Home`
(`d2rzcb85nwgh4m`, region `us-east-1`). The `main` branch automatically deploys.
Check deployment status with:

```sh
aws amplify list-jobs --app-id d2rzcb85nwgh4m --branch-name main --region us-east-1 --max-results 3
```

Keep React and its CommonJS dependents under Rollup's automatic chunk ordering.
The former package-based manual chunks introduced circular imports and caused
`Cannot read properties of undefined (reading 'forwardRef')` in production.
Verify release builds with `npm run build` and `npm run preview`; the dev server
alone does not exercise production chunk initialization.
