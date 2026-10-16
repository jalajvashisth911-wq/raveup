import ReactMarkdown from "react-markdown";
import { Crosshair } from "lucide-react";
import LocatorToolCallCard from "@/components/crewlocator/LocatorToolCallCard";

const markdownComponents = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 last:mb-0 space-y-1 list-disc pl-4">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 last:mb-0 space-y-1 list-decimal pl-4">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
};

export default function LocatorMessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={
          isUser
            ? "max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-md bg-primary text-primary-foreground text-sm"
            : "max-w-[92%] px-4 py-3 rounded-2xl rounded-bl-md bg-secondary border border-border/50 text-sm"
        }
      >
        {!isUser && (
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary mb-1.5">
            <Crosshair className="w-3.5 h-3.5" />
            Crew locator
          </p>
        )}
        {message.content &&
          (isUser ? (
            <p className="whitespace-pre-wrap">{message.content.split("\n(")[0]}</p>
          ) : (
            <div className="text-muted-foreground leading-relaxed">
              <ReactMarkdown components={markdownComponents}>{message.content}</ReactMarkdown>
            </div>
          ))}
        {message.tool_calls?.map((toolCall, index) => (
          <LocatorToolCallCard key={index} toolCall={toolCall} />
        ))}
      </div>
    </div>
  );
}