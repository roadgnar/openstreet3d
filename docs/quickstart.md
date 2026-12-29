# Quickstart

Put a real street on a web page. There is nothing to install.

## Make a page

Save this as `index.html` and open it in your browser.

```html
<canvas style="width:100%;height:100vh"></canvas>
<script type="module">
  import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js'

  const canvas = document.querySelector('canvas')
  await openStreet(canvas, { at: 'davis-square', spin: true })
</script>
```

## Change the street

Swap `davis-square` for any latitude and longitude in the US.

```js
await openStreet(canvas, { at: '36.16105,-86.77755', spin: true })
```

Only have an address? [Look it up](api-find.md) first. Streets opened by coordinates are built from public LiDAR while you wait, which takes about 10 to 30 seconds.

## Make it do something

This drops a ball wherever you click.

```js
const street = await openStreet(canvas, { at: 'davis-square' })
const { THREE, scene } = street

street.onClick(spot => {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5), new THREE.MeshStandardMaterial({ color: 'red' }))
  ball.position.copy(spot)
  scene.add(ball)
})
```

## Prefer Python?

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
```

```python
import openstreet3d as os3d

street = os3d.open("416 Broadway, Nashville TN")
street.save("broadway.ply")
```

Next, read about the [browser library](browser.md) or [Python](python.md), or start from an [example](https://openstreet3d.org/examples/).
