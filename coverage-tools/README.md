# Tidebound authored coverage

The PR-only coverage steps run alongside the existing checks. They compile the three authored TypeScript runtime files, verify the output byte for byte against the tracked JavaScript, then measure authored lines and branches with fixture-driven gameplay tests.
The fixtures exercise game logic and browser APIs through controlled substitutes, not GPU or browser hardware. The existing browser CI checks remain unchanged.
The targets are at least 85% lines and 80% branches.
