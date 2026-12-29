import ChangwonBiennale from './ChangwonBiennale.js';
import BulmosanGoods from './BulmosanGoods.js';

// 기존 정적 프로젝트
export const STATIC_PROJECTS = [
  {
    ...ChangwonBiennale,
    number: '01',
  },
  {
    ...BulmosanGoods,
    number: '02',
  },
  {
    id: 'lantern-project',
    number: '03',
    title: '인터넷 소원연등',
    description: '인터넷 소원연등 프로젝트',
    image: null,
    storage: {
      bucket: 'spr_sg',
      paths: [
        '56PPlbSdz0Xk59Mfsl_EVBYcBWxDHmjokGB7k676N07ISlHbCSgOnkth7u12Ww8yZWg2qwUteIxt3qDutv5s-RgGpCacRDPMzb2Ud3fWmYyPohpUJqHjxShq3ny3I4QDvm7kqRUThxtlbJq28zEA10GhNbq1vqtu_nFKSnrft8fUNdvJIOcMSq5ZjNuLCDVW.jpg',
      ],
    },
    link: '/lantern',
  },
];
