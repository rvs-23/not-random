/**
 * @file matrix/js/commands/redpill.js
 * Hidden: the red pill, and the real world.
 */

import { playScene } from "../effects/scene.js";

export default async function redpillCommand(args, context) {
  const { appendToTerminal, terminalController, rainEngine, config } = context;
  // Not escaped: decodeReveal writes plain text.
  const name = config.user.name?.split(" ")[0] || "Neo";

  await playScene(terminalController, async ({ reveal, pause }) => {
    document.body.classList.add("redpill-flash");
    try {
      const line1 = appendToTerminal("");
      await reveal(line1, "You take the red pill...", { duration: 800 });
      await pause(600);

      terminalController.applyTheme("crimson");
      if (rainEngine?.refreshColors) rainEngine.refreshColors();
      if (rainEngine?.applyPreset) rainEngine.applyPreset("storm");
      rainEngine?.swell({ ms: 3000, tint: "#ff2a2a" });

      await pause(400);

      const line2 = appendToTerminal("");
      await reveal(line2, `Welcome to the real world, ${name}.`, {
        duration: 1200,
      });
      await pause(800);

      appendToTerminal(
        "<div class='output-text-small' style='opacity:0.7'>Remember... all I'm offering is the truth. Nothing more.</div>",
      );
    } finally {
      document.body.classList.remove("redpill-flash");
    }
  });
}
