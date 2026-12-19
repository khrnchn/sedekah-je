import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { BlogDocument, BlogDocumentNode } from "@/lib/blog";
import { QrField, QrComparison } from "./qr-diagrams";

type Props = {
	content: BlogDocument;
};

function renderMarks(text: string, marks: BlogDocumentNode["marks"]) {
	if (!marks || marks.length === 0) {
		return text;
	}

	return marks.reduce<ReactNode>((acc, mark, index) => {
		if (mark.type === "bold") {
			return <strong key={index}>{acc}</strong>;
		}
		if (mark.type === "italic") {
			return <em key={index}>{acc}</em>;
		}
		if (mark.type === "link") {
			const href = typeof mark.attrs?.href === "string" ? mark.attrs.href : "#";
			const external =
				href.startsWith("http://") || href.startsWith("https://");
			if (external) {
				return (
					<a
						key={index}
						href={href}
						target="_blank"
						rel="noopener noreferrer"
						className="underline underline-offset-4"
					>
						{acc}
					</a>
				);
			}
			return (
				<Link key={index} href={href} className="underline underline-offset-4">
					{acc}
				</Link>
			);
		}
		return acc;
	}, text);
}

function renderInline(node: BlogDocumentNode, key: string) {
	if (node.type !== "text") {
		return null;
	}
	return <span key={key}>{renderMarks(node.text ?? "", node.marks)}</span>;
}

function renderChildren(nodes: BlogDocumentNode[] | undefined, prefix: string) {
	if (!nodes) return null;
	return nodes.map((node, index) => renderNode(node, `${prefix}-${index}`));
}

function renderNode(node: BlogDocumentNode, key: string): ReactNode {
	switch (node.type) {
		case "paragraph":
			return (
				<p key={key} className="leading-7 sm:leading-8">
					{renderChildren(node.content, key)}
				</p>
			);
		case "heading": {
			const level = Number(node.attrs?.level ?? 2);
			if (level === 3) {
				return (
					<h3 key={key} className="-mb-2 mt-3 text-xl font-semibold">
						{renderChildren(node.content, key)}
					</h3>
				);
			}
			return (
				<h2
					key={key}
					className="-mb-2 mt-5 text-balance text-xl font-bold tracking-tight sm:text-2xl"
				>
					{renderChildren(node.content, key)}
				</h2>
			);
		}
		case "blockquote":
			return (
				<blockquote
					key={key}
					className="rounded-xl border border-border bg-card px-5 py-4 font-medium"
				>
					{renderChildren(node.content, key)}
				</blockquote>
			);
		case "bulletList":
			return (
				<ul key={key} className="list-disc space-y-2 pl-6 marker:text-primary">
					{renderChildren(node.content, key)}
				</ul>
			);
		case "orderedList":
			return (
				<ol
					key={key}
					className="list-decimal space-y-2 pl-6 marker:font-bold marker:text-primary"
				>
					{renderChildren(node.content, key)}
				</ol>
			);
		case "listItem":
			return <li key={key}>{renderChildren(node.content, key)}</li>;
		case "codeBlock": {
			const codeText =
				node.content?.map((child) => child.text ?? "").join("\n") ?? "";
			if (node.attrs?.language === "sj-qr-field" && codeText === "52040000")
				return <QrField key={key} value={codeText} />;
			if (node.attrs?.language === "sj-qr-comparison")
				return <QrComparison key={key} data={codeText} />;
			return (
				<pre
					key={key}
					className="overflow-x-auto rounded-md bg-muted p-4 text-sm"
				>
					<code>{codeText}</code>
				</pre>
			);
		}
		case "horizontalRule":
			return <hr key={key} className="my-8" />;
		case "image": {
			const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
			const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
			if (!src) return null;
			return (
				<div key={key} className="my-6">
					<Image
						src={src}
						alt={alt}
						width={1200}
						height={630}
						className="h-auto w-full rounded-md border"
					/>
				</div>
			);
		}
		case "text":
			return renderInline(node, key);
		default:
			return null;
	}
}

export function BlogRenderer({ content }: Props) {
	if (!content?.content?.length) {
		return <p className="text-muted-foreground">Belum ada kandungan.</p>;
	}

	return (
		<div className="flex flex-col gap-5 text-base [overflow-wrap:anywhere] sm:text-[1.0625rem] [&_a:hover]:decoration-2 [&_a]:text-primary">
			{content.content.map((node, index) => renderNode(node, `node-${index}`))}
		</div>
	);
}
