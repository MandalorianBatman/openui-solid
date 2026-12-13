import { render } from "@solidjs/web";
import { App } from "./App";
import { showcase } from "./showcase";

render(() => <App edition={showcase} />, document.getElementById("root")!);
