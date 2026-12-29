# Testing the actorpals 2.0 beta

Thank you for trying this. actorpals puts animated characters into children's
learning apps, in SVG or 3D. You send a small JSON frame, or call `react('correct')`,
and the character performs it.

We want to learn two things before the release: can you get a character working
from the guides alone, and does it hold up in a real app? Where you got stuck is
the most useful thing you can tell us, even if you solved it.

## Install

You need Node 18 or later. In your own app, or an empty project:

```bash
npm install actorpals@beta
```

For the 3D characters, also:

```bash
npm install three
```

Imports are the normal ones, such as `import { ActorRig } from 'actorpals'`.
Where a guide says `npm install actorpals`, use `actorpals@beta` instead. Please
keep a beta out of apps that real children use.

The library is free for noncommercial use only (see the
[licence section](../README.md#licence)). As a tester you may also try the beta in
a commercial project, to test and evaluate it, until 2.0.0 is released. Shipping a
commercial product with it needs a commercial licence.

If you were sent the beta as a folder, you can also install without the npm
registry. Copy the `.tgz` file beside this guide next to your `package.json`:

```bash
npm install ./actorpals-2.0.0-beta.2.tgz
```

## What to try

Take them in order and stop when you like. The first three matter most. Please
use only the guides, and note anything you had to guess.

1. **Put a character on a page** and make it wave. Start from
   [Getting started](../docs/getting-started.md). Note roughly how long it took.
2. **Build one small lesson moment.** Ask a question, let the character wait,
   then react to a right and a wrong answer.
   [States and reactions](../docs/states-and-reactions.md) has the calls.
3. **Open it on a real phone or tablet.** Is it smooth? Do taps work? Does it
   still look right when the screen turns?
4. **Show the same character in 3D.** See [3D](../docs/3d.md).
5. **Make it speak** a sentence, with your own audio if you have some. See
   [Speech](../docs/speech.md).
6. **Let an AI model direct it**, if you already use one. See
   [AI control](../docs/ai.md). The calls go through your own account, at your cost.
7. **Upgrade an app from 1.x**, if you have one. The old package was called
   `pixel-wizards-charachters`. See [Migrating to 2.0](../docs/migrating-to-2.md).

If a child tries it with you, tell us what they did in general terms. Please do
not send names, photos, video or recordings of children.

## What we already know

No need to report these:

- Speech moves the mouth only. Your app plays the sound. English mouth shapes
  are a rough approximation from the spelling.
- In 2D, wheels do not turn. They do in 3D.
- In a hug, Nilu's flipper touches the beak. Fili's trunk can cover the mouth.
- Many mouth shapes look alike when a character is small.
- The studio described at the end of Getting started is not in this kit.
- Browsers limit how many 3D characters one page can hold. See
  [Performance](../docs/performance.md).

It has been tested automatically in Chrome, Firefox and WebKit (the engine of
Safari) on a Mac, and on simulated phone screens. It has not been tested with a
live AI model or a real voice service, so reports on those are especially welcome.

## Send feedback

Fill in [FEEDBACK.md](FEEDBACK.md) and send it to the person who gave you this
beta. Short answers are fine, and one problem reported today is better than a
full form next month. The library sends no usage data, so we only know what you
tell us.

To remove the beta:

```bash
npm uninstall actorpals
```
