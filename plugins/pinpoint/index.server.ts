import type { PluginServerContext } from "@getpaseo/plugin/server";
import { searchQuestions } from "./shared/questions";

export default function contribute(server: PluginServerContext) {
  server.handle(searchQuestions, async () => ({ items: [] }));
  return () => {};
}
