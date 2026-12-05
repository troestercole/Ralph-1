import { TextAttributes } from "@opentui/core";

export interface AppProps {
  iterations: number;
  useYolobox: boolean;
  prdDir: string;
}

export function App({ iterations, useYolobox, prdDir }: AppProps) {
  return (
    <box flexDirection="column" flexGrow={1}>
      <box alignItems="center" justifyContent="center" flexGrow={1}>
        <text attributes={TextAttributes.BOLD}>Ralph</text>
        <text attributes={TextAttributes.DIM}>No agents running.</text>
        <text attributes={TextAttributes.DIM}>Press c to spawn a new agent.</text>
        <text attributes={TextAttributes.DIM}>
          {`${prdDir} · ${iterations} iterations${useYolobox ? " · yolobox" : ""}`}
        </text>
      </box>
    </box>
  );
}
