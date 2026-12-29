import { openStreet } from '/lib/openstreet3d.js';
// A still picture shows first. The live street fades in over it when it has loaded.
const canvas = document.querySelector('#street'), small = innerWidth < 760;
openStreet(canvas, { at: 'davis-square', max: small ? 25e4 : 6e5, controls: 'turn', spin: true, reveal: false, distance: small ? 165 : 128, pitch: .36, yaw: 2.5, shift: [0, small ? .22 : .24] })
  .then(() => { canvas.classList.add('on'); document.body.dataset.ready = 1; }).catch(() => { document.body.dataset.ready = 'off'; });
