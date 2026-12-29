import { Platform, View } from "react-native";
import type { PluginClientContext, PluginComposerPillItemProps } from "@getpaseo/plugin/client";
import { installSelection, markerPrefix } from "./client/web";
import { questionSourceId, searchQuestions } from "./shared/questions";

function ComposerMarker({ agentId }: PluginComposerPillItemProps) {
  return <View testID={markerPrefix + agentId} />;
}

export default function contribute(client: PluginClientContext) {
  if (Platform.OS !== "web") return () => {};
  const removeSource = client.addAttachmentSource({
    id: questionSourceId,
    title: "Pinpoint",
    icon: "Pin",
    pickerTitle: "Pinpoint questions",
    searchPlaceholder: "Select a passage in an agent reply to add a question",
    search: searchQuestions,
  });
  const removeMarker = client.addComposerPillItem({
    id: "composer-marker",
    title: "Pinpoint",
    Component: ComposerMarker,
  });
  let nextQuestion = 0;
  const sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const removeSelection = installSelection((agentId, quote, question) => {
    const [composer] = client.composers({ agentId });
    if (!composer) return false;
    const id = `${sessionId}-${++nextQuestion}`;
    const excerpt = quote.split("\n").map((line) => `> ${line}`).join("\n");
    composer.addAttachment({
      sourceId: questionSourceId,
      item: {
        id,
        identifier: "Question",
        title: question,
        url: `pinpoint:question/${id}`,
        text: `${excerpt}\n\nQuestion: ${question}`,
        resourceType: "question",
      },
    });
    return true;
  });
  return () => {
    removeSelection();
    removeMarker();
    removeSource();
  };
}
