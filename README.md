# Beat Adam

**Find the lowest point in the fog before the algorithm that trains neural networks does.**

[Play today's map](https://thevhizheni.github.io/beat-adam/)

![A finished round: the fog has lifted and four paths cross a coloured landscape](docs/finished.png)

You get 15 moves and a torch. Adam, Momentum and SGD start from the same spot with the same reach. When you run out of moves the fog lifts and you see where everyone went. There's a new map every day, and it's the same for everyone.

## Why it's interesting

Training a neural network is a search for low ground on a landscape nobody can see. This is that search in two dimensions.

| | Sees | Doesn't see |
|---|---|---|
| **You** | Heights in a small circle | The exact slope |
| **The optimizers** | The exact slope under their feet | Anything else |

Play a few rounds and you'll run into the real problems: getting stuck in a dip that isn't the lowest one, overshooting, and deciding when to climb in order to find something better.

## Is it a fair race?

- Everyone has the same start, the same 15 moves and the same maximum step.
- Everyone is scored on the lowest point they stood on, not where they finished.
- Learning rates were picked by average result over 300 practice maps and never change: SGD 0.003, Momentum 0.002, Adam 0.12.
- Two dimensions and 15 steps don't suit Adam. Beating it here says nothing about training real networks, where it has far more steps and dimensions to work with.

## How it works

Plain JavaScript, with no libraries and no build step.

- [`src/landscape.js`](src/landscape.js) builds each map from a seed: a shallow bowl plus nine hills and pits. It's all formulas, so the slope is exact.
- [`src/optimizers.js`](src/optimizers.js) has the three update rules in about 30 lines.
- [`src/game.js`](src/game.js) handles drawing and input.

The tests check the slope against a numerical estimate, Adam's first step against the published formula, and that nobody can take an illegal move.

## Run it yourself

```bash
git clone https://github.com/THEVHIZHENI/beat-adam.git
cd beat-adam
npm start      # then open http://localhost:8080
npm test
```

`npm start` uses Python's built-in web server. Any static server works.

## Ideas for contributors

- Another optimizer, such as RMSProp, AdaGrad or Nesterov
- A mode that shows you the slope and hides the heights
- Streaks and a history of your daily results

## License

[MIT](LICENSE)
