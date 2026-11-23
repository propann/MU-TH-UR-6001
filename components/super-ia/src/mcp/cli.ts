import { serveObsidianMcp } from "./obsidian-server.js";

export function handleMcpCommand(command: string, args: string[]): boolean {
  if (command !== "mcp") return false;
  if (args[0] !== "obsidian" || args.length !== 1) throw new Error("Usage : superia mcp obsidian");
  serveObsidianMcp();
  return true;
}
