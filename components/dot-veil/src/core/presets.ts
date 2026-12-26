import {defaults,type Settings} from './settings';

// Group presets are plain settings. A partial change never overwrites the
// other group, the field layout or the selected palette.
function subset<K extends keyof Settings>(...keys:K[]):Pick<Settings,K>{
 return Object.fromEntries(keys.map(k=>[k,defaults[k]])) as Pick<Settings,K>;
}
const light=subset('profile','speed','reverse','rollRate','flow','sway','phase','sheen','sheenRate','sheenWidth',
 'exposure','spread','curve','tilt','sharpness','layers');
const cursor=subset('interactive','radius','strength','response','trail','rise','release','boost','coreWidth','halo');

export const lightPresets={
 Silk:light,
 Still:{...light,speed:0,exposure:0,flow:0},
 Tide:{...light,profile:'swell',flow:90,speed:26,sway:83,phase:34,reverse:true,rollRate:85,sheenRate:82,
  sheen:91,sheenWidth:138,exposure:98,spread:124,curve:108,tilt:-8,sharpness:92,layers:87},
 Sweep:{...light,profile:'ribbon',flow:0,speed:53,sway:55,phase:18,rollRate:0,sheenRate:112,sheen:126,
  sheenWidth:52,exposure:104,spread:81,curve:60,tilt:-53,sharpness:125,layers:73},
} as const;
export const cursorPresets={
 Soft:cursor,
 Direct:{...cursor,radius:128,strength:19,response:0,trail:0,boost:0,coreWidth:290,halo:84,rise:138,release:150},
 Mist:{...cursor,radius:186,strength:28,response:152,trail:450,rise:238,release:285,boost:20,coreWidth:221,halo:114},
 Comet:{...cursor,radius:97,strength:59,response:68,trail:760,rise:112,release:124,boost:85,coreWidth:80,halo:55},
};

export const scenes={
 Silk:{...defaults},
 Halo:{...defaults,...cursorPresets.Direct,
  followTheme:false,ground:'#06070a',page:'#06070a',ink:'#59617a',accent:'#c1cfec',glint:'#fffdfa',
  profile:'arc',speed:0,flow:0,phase:12,spacing:8,size:39,growth:82,base:11,exposure:90,spread:94,
  sharpness:112,height:40,curve:96,layers:56,margin:16,fade:23,quiet:0,portrait:false,bloom:0},
 // Preserve the original settings for existing imports.
 Original:{...defaults,...lightPresets.Still,...cursorPresets.Direct,
  followTheme:false,ground:'#111214',page:'#131416',ink:'#cad2dc',accent:'#f8fbff',glint:'#ffffff',
  spacing:12,size:17,growth:0,base:9,margin:0,fade:33,quiet:0,portrait:false,upper:true,bandWidth:864,bandHeight:63,bloom:79,touch:false},
 Tide:{...defaults,...lightPresets.Tide,...cursorPresets.Mist,
  followTheme:false,ground:'#040b13',page:'#040b13',ink:'#364e71',accent:'#479ee3',glint:'#bcfff9',
  spacing:7,base:13,size:46,height:43,margin:13,bloom:18,quiet:39,fade:25},
 Sweep:{...defaults,...lightPresets.Sweep,...cursorPresets.Comet,
  followTheme:false,ground:'#0d0b0a',page:'#0d0b0a',ink:'#624d45',accent:'#e9a573',glint:'#fff5d6',
  spacing:6,size:50,growth:95,height:45,base:12,margin:12,quiet:24,portraitShade:65},
} satisfies Record<string,Settings>;
