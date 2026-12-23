"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";
import { DISALLOWED_ELEMENTS, safeUrl } from "../markdown";

/** react-markdown truyền thêm `node` (cây cú pháp) vào mỗi thẻ; bỏ đi để không gắn nó lên phần tử DOM. */
function domProps<T extends { node?: unknown }>(all: T): Omit<T, "node"> {
  const rest = { ...all };
  delete rest.node;
  return rest;
}

/**
 * Hiển thị nội dung Markdown (bài bảng tin, đoạn căn cứ của trợ lý chính sách). Có cú pháp GFM (bảng, gạch ngang).
 * Không render HTML thô, chặn ảnh và liên kết không phải http(s) / mailto (xem markdown.ts). Liên kết mở tab mới.
 */
export function MarkdownContent({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("space-y-3 text-sm leading-relaxed break-words", className)}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={DISALLOWED_ELEMENTS}
        urlTransform={safeUrl}
        components={{
          a: (props) => (
            <a {...domProps(props)} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2" />
          ),
          // Ba cỡ chữ của thanh công cụ: # lớn, ## vừa, ### nhỏ (đậm cùng cỡ chữ thường)
          h1: (props) => <h2 {...domProps(props)} className="pt-2 text-xl font-semibold tracking-tight" />,
          h2: (props) => <h3 {...domProps(props)} className="pt-2 text-lg font-semibold" />,
          h3: (props) => <h4 {...domProps(props)} className="pt-1 font-semibold" />,
          hr: (props) => <hr {...domProps(props)} className="my-4 border-border" />,
          ul: (props) => <ul {...domProps(props)} className="list-disc space-y-1 pl-5" />,
          ol: (props) => <ol {...domProps(props)} className="list-decimal space-y-1 pl-5" />,
          blockquote: (props) => <blockquote {...domProps(props)} className="border-l-2 pl-3 text-muted-foreground" />,
          code: (props) => <code {...domProps(props)} className="rounded bg-muted px-1 py-0.5 text-xs" />,
          // Bảng rộng thì cuộn ngang trong khung, không đẩy vỡ bố cục
          table: (props) => (
            <div className="overflow-x-auto rounded-md border">
              <table {...domProps(props)} className="w-full border-collapse text-left [&_tr:last-child_td]:border-b-0" />
            </div>
          ),
          th: (props) => <th {...domProps(props)} className="border-b bg-muted/60 px-2 py-1.5 align-top font-semibold" />,
          td: (props) => <td {...domProps(props)} className="border-b px-2 py-1.5 align-top" />,
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
