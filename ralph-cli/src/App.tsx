import { TextAttributes } from "@opentui/core";

export function App() {
  return (
    <box flexDirection="column" flexGrow={1}>
      <box alignItems="center" justifyContent="center" flexGrow={1}>
        <text attributes={TextAttributes.BOLD}>Ralph</text>
        <text attributes={TextAttributes.DIM}>No agents running.</text>
        <text attributes={TextAttributes.DIM}>Press c to spawn a new agent.</text>
      </box>
    </box>
  );
}
