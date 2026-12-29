import { openStreet } from '/lib/openstreet3d.js';
const canvas = document.querySelector('#street'), small = innerWidth < 760;
openStreet(canvas, { at: 'davis-square', max: small ? 35e4 : 9e5, controls: 'turn', spin: true, reveal: true, distance: small ? 165 : 128, pitch: .36, yaw: 2.5, shift: [0, small ? .22 : .24] })
  .then(s => { canvas.classList.add('on'); document.body.dataset.ready = 1; window.street = s; }).catch(() => { document.body.dataset.ready = 'off'; });
