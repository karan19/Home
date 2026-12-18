import Placement from './Placement';
import { getFeatureConfig } from '../config/interactiveFeatures';
import SportsMemorabilia from './interactive/SportsMemorabilia';
import AnimatedPoster from './interactive/AnimatedPoster';
import PersonalProps from './upper-floor/decorations/PersonalProps';
import React from 'react';
// Coordinate Configurations
import { ENTERTAINMENT, LIVING_ROOM, KITCHEN } from '../config/groundFloorCoordinates';
import { BEDROOM, OFFICE, SEATING_AREA, FITNESS, DECORATIONS } from '../config/upperFloorCoordinates';

// Ground Floor - Kitchen
import KitchenIsland from './ground-floor/kitchen/KitchenIsland';
import Kitchen from './ground-floor/kitchen/Kitchen';
import Refrigerator from './ground-floor/kitchen/Refrigerator';
import CoffeeMachine from './ground-floor/kitchen/CoffeeMachine';
import CoffeeStationTable from './ground-floor/kitchen/CoffeeStationTable';
import WaterCooler from './ground-floor/kitchen/WaterCooler';

// Ground Floor - Living Room
import Sofa from './ground-floor/living-room/Sofa';
import CoffeeTable from './ground-floor/living-room/CoffeeTable';
import WorldCupDisplay from './ground-floor/living-room/WorldCupDisplay';
import BarcelonaCrest from './ground-floor/living-room/BarcelonaCrest';
import Bookshelf from './ground-floor/living-room/Bookshelf';

// Ground Floor - Entertainment
import TV from './ground-floor/entertainment/TV';
import TVTable from './ground-floor/entertainment/TVTable';
import PlayStation from './ground-floor/entertainment/PlayStation';
import PSController from './ground-floor/entertainment/PSController';

// Upper Floor - Bedroom
import Bed from './upper-floor/bedroom/Bed';
import Pillow from './upper-floor/bedroom/Pillow';

// Upper Floor - Office
import WorkDesk from './upper-floor/office/WorkDesk';

// Upper Floor - Seating Area
import AccentChair from './upper-floor/seating-area/AccentChair';
import SmallTable from './upper-floor/seating-area/SmallTable';
import ChessBoard from './upper-floor/seating-area/ChessBoard';

// Upper Floor - Fitness
import PunchingBag from './upper-floor/fitness/PunchingBag';

// Upper Floor - Decorations
import Rug from './upper-floor/decorations/Rug';
import WallClock from './upper-floor/decorations/WallClock';
import DrawerTable from './upper-floor/decorations/DrawerTable';
import BluetoothSpeaker from './upper-floor/decorations/BluetoothSpeaker';
import SupplementBox from './upper-floor/decorations/SupplementBox';
import PottedPlant from './upper-floor/decorations/PottedPlant';

// Interactive Posters
import MessiPoster from './interactive/MessiPoster';
import AliPoster from './interactive/AliPoster';
import JobsPoster from './interactive/JobsPoster';
import DwightPoster from './interactive/DwightPoster';
import CarlsenPoster from './interactive/CarlsenPoster';
import MuskPoster from './interactive/MuskPoster';
import BezosPost from './interactive/BezosPost';

function Furniture({ dayMode }) {
  return (
    <group name="Furniture">
      <PersonalProps />
      <group name="Furniture_GroundLevel">
        <Placement id="cooking">
          <Kitchen position={KITCHEN.kitchen.position} />
          <Refrigerator position={KITCHEN.refrigerator.position} />
        </Placement>
        <Placement id="island">
          <KitchenIsland position={KITCHEN.kitchenIsland.position} />
        </Placement>
        <Placement id="station">
          <WaterCooler position={KITCHEN.waterCooler.position} />
          <CoffeeStationTable position={KITCHEN.coffeeStationTable.position} />
          <CoffeeMachine position={KITCHEN.coffeeMachine.position} />
        </Placement>
        <Placement id="sofa">
          <Sofa position={LIVING_ROOM.sofa.position} />
          <CoffeeTable position={LIVING_ROOM.coffeeTable.position} />
          <TVTable position={ENTERTAINMENT.tvTable.position} />
          <TV position={ENTERTAINMENT.tv.position} rotation={ENTERTAINMENT.tv.rotation} />
          <WorldCupDisplay />
          <PlayStation position={ENTERTAINMENT.playstation.position} />
          <PSController position={ENTERTAINMENT.psController.position} rotation={ENTERTAINMENT.psController.rotation} />
        </Placement>
        <Placement id="bookshelf">
          <Bookshelf dayMode={dayMode} position={LIVING_ROOM.bookshelf.position} rotation={LIVING_ROOM.bookshelf.rotation} />
        </Placement>
        <PottedPlant position={[4.24,.1,2.32]} height={1.35} rotation={.55}/>
        <Placement id="rightWall">
          <BarcelonaCrest position={LIVING_ROOM.barcelonaCrest.position} rotation={LIVING_ROOM.barcelonaCrest.rotation} />
          <SportsMemorabilia featureName="sachin" />
        </Placement>
      </group>
      <group name="Furniture_UpperLevel">
        <Placement id="coffee">
          <Bed position={BEDROOM.bed.position} rotation={BEDROOM.bed.rotation} />
          <Pillow position={BEDROOM.pillow.position} />
        </Placement>
        <Placement id="desk">
          <WorkDesk position={OFFICE.workDesk.position} rotation={OFFICE.workDesk.rotation} />
        </Placement>
        <Placement id="reading">
          <AccentChair position={SEATING_AREA.accentChair1.position} rotation={SEATING_AREA.accentChair1.rotation} />
          <SmallTable position={SEATING_AREA.smallTable.position} />
          <AccentChair position={SEATING_AREA.accentChair2.position} rotation={SEATING_AREA.accentChair2.rotation} />
          <ChessBoard />
        </Placement>
        <Placement id="meditation">
          <Rug position={DECORATIONS.rug.position} width={DECORATIONS.rug.width} depth={DECORATIONS.rug.depth} />
        </Placement>
        <Placement id="clock">
          <WallClock position={DECORATIONS.wallClock.position} scale={DECORATIONS.wallClock.scale} />
        </Placement>
        <Placement id="drawer">
          <DrawerTable position={DECORATIONS.drawerTable.position} />
          <BluetoothSpeaker position={DECORATIONS.bluetoothSpeaker.position} />
          <SupplementBox />
        </Placement>
        <Placement id="rightWall">
          <PunchingBag position={FITNESS.punchingBag.position} />
          <SportsMemorabilia featureName="jordan" />
        </Placement>
        <Placement id="tennis">
          <SportsMemorabilia featureName="federer" />
        </Placement>
        <PottedPlant position={DECORATIONS.pottedPlant1.position} height={DECORATIONS.pottedPlant1.height} rotation={DECORATIONS.pottedPlant1.rotation} />
        <PottedPlant position={DECORATIONS.pottedPlant2.position} height={DECORATIONS.pottedPlant2.height} rotation={DECORATIONS.pottedPlant2.rotation} />
      </group>
      <group name="Wall_Portraits">
        <DwightPoster />
        <AnimatedPoster featureName="sachin" />
        <MessiPoster />
        <AliPoster />
        <JobsPoster />
        <MuskPoster />
        <BezosPost />
        <CarlsenPoster />
        <AnimatedPoster featureName="einstein" />
        <AnimatedPoster featureName="huberman" />
        {getFeatureConfig('jordan').poster.image && <AnimatedPoster featureName="jordan" />}
        <AnimatedPoster featureName="federer" />
      </group>
    </group>
  );
}

export default Furniture;
