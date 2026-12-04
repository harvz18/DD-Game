# DD development instruction kit
Copy the contents (including hidden `.agents`) into the project root. If files already exist, merge rather than overwrite. `DD Game Mechanics.md` is the unchanged approved V12 source. `AGENTS.md` is the global agent instruction file; `.agents/skills/*/SKILL.md` contains eight task-specific skills. This kit is documentation, not a runnable game or deployment. Verify your Codex version discovers skills; if not, explicitly instruct it to read the specified paths.

Start Codex with: Read AGENTS.md and DD Game Mechanics.md, inspect the repository, load dd-architecture and dd-qa, and implement only the foundation phase. Establish tests and report actual results before advancing. Preserve V12.

Architecture decisions are recommendations, not existing implementation. D1/R2 and native wrappers are deferred until needed. Cloudflare active multiplayer capacity and mobile performance require benchmarking. Official references: https://capacitorjs.com/docs ; https://threejs.org/manual/pages/physics.html ; https://pmndrs.github.io/react-three-rapier/ ; https://developers.cloudflare.com/durable-objects/ .
