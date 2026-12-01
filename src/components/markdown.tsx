import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isAffiliateLink } from "@/lib/seo/links";
import { slugifyHeading } from "@/lib/seo/score";
import { splitShortcodes } from "@/lib/shortcodes";
import { ProductBox, type ProductBoxData } from "./product-box";

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement<{ children?: ReactNode }>(c) ? textOf(c.props.children) : ""))
    .join("");
}

// react-markdown does not render raw HTML, so article bodies can't inject scripts.
export function Markdown({ children, products = {} }: { children: string; products?: Record<number, ProductBoxData> }) {
  return (
    <div className="prose prose-lg prose-neutral max-w-none prose-headings:scroll-mt-24 prose-headings:font-serif prose-headings:text-forest-900 prose-a:text-forest-700 prose-li:my-1 prose-img:rounded-xl prose-table:text-base">
      {splitShortcodes(children).map((seg, i) =>
        seg.kind === "product" ? (
          products[seg.id] ? <ProductBox key={i} p={products[seg.id]} /> : null
        ) : (
          <Chunk key={i}>{seg.text}</Chunk>
        ),
      )}
    </div>
  );
}

function Chunk({ children }: { children: string }) {
  return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => <h2 id={slugifyHeading(textOf(children))}>{children}</h2>,
          h3: ({ children }) => <h3 id={slugifyHeading(textOf(children))}>{children}</h3>,
          a: ({ href = "", children }) => {
            const external = /^https?:\/\//.test(href);
            const rel = isAffiliateLink(href) ? "sponsored nofollow noopener" : external ? "noopener" : undefined;
            return (
              <a href={href} {...(external ? { target: "_blank", rel } : {})}>
                {children}
              </a>
            );
          },
          // eslint-disable-next-line @next/next/no-img-element
          img: ({ src, alt }) => <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} loading="lazy" />,
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
  );
}
