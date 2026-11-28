type CompanionId = 'kael'|'ilea'|'ren';
type EnemyId = 'brinebound';
type UnitId = CompanionId|EnemyId;
type CharacterSkill = {id:string;name:string;detail:string;cost:number;type:'damage'|'heal'|'party-heal'|'ether-skill';multiplier:number;delay:number;pierce?:number};
type BaseUnit = {name:string;hp:number;maxHp:number;power:number;defense:number;speed:number};
type CompanionTemplate = BaseUnit & {id:CompanionId;role:string;mark:string;color:string;hair:string;mp:number;maxMp:number;magic:number;skill:CharacterSkill};
type Companion = CompanionTemplate & {skills:CharacterSkill[];guarding?:boolean};
type Enemy = BaseUnit & {id:EnemyId;epithet:string;role?:never;mark?:never};
type Combatant = Companion|Enemy;
type SceneMode = 'title'|'field'|'battle';
type GridReturn = 'title'|'field'|'ending';
type SceneEffectKind = 'strike'|'cast'|'guard'|'heal'|'enemy';
type SceneEffect = {source:UnitId;target:UnitId;kind:SceneEffectKind;start:number;duration:number};
type GridStat = 'maxHp'|'maxMp'|'power'|'magic'|'defense'|'speed';
type GridReward = Partial<Record<GridStat,number>> & {skill?:CharacterSkill};
type GridMember = {sp:number;nodes:string[]};
type GridNode = {id:string;row:number;col:number;x:number;y:number;type:string;label:string;mark:string;owner:CompanionId|null;reward:GridReward;starterFor:CompanionId|null};
type GridProfile = {version:1;party:Record<CompanionId,GridMember>;victories:number};
type GridAPI = {
 nodes:GridNode[];byId:Record<string,GridNode>;edges:[string,string][];starters:Record<CompanionId,string>;
 readonly profile:GridProfile;character(id:CompanionId):GridMember;
 isActive(id:CompanionId,node:string):boolean;isReachable(id:CompanionId,node:string):boolean;activate(id:CompanionId,node:string):boolean;
 enhance(template:CompanionTemplate):Companion;award(points?:number):void;
 describeNode(id:CompanionId,node:string):(GridNode & {active:boolean;reachable:boolean;affordable:boolean})|null;svg(id:CompanionId,selected:string|null):string;
};
interface TideRenderer {
 setMode(mode:SceneMode):void;setPlayer(x:number,z:number,walking?:boolean,facing?:number):void;
 setFocus(id:UnitId|null):void;setState(party:Companion[],enemy:Enemy|null,activeId:UnitId|null):void;
 animate(source:UnitId,target:UnitId,kind?:SceneEffectKind):void;
}
interface Window { TideScene:new(canvas:HTMLCanvasElement)=>TideRenderer;Tidewheel:GridAPI;webkitAudioContext?:typeof AudioContext }
declare const TideScene:Window['TideScene'];
declare const Tidewheel:GridAPI;
