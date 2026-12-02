import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogRenderer } from "@/components/blog/blog-renderer";
import PageFooter from "@/components/layout/page-footer";
import { Header } from "@/components/shared/header";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { isValidBlogDocument } from "@/lib/blog";
import {
	getPublishedBlogBySlug,
	getPublishedBlogSlugs,
} from "@/lib/queries/blog";
import { formatDate } from "@/lib/utils";

type Props = {
	params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
	const slugs = await getPublishedBlogSlugs();
	return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const post = await getPublishedBlogBySlug(slug);
	if (!post) {
		return {};
	}

	const title = post.metaTitle || post.title;
	const description =
		post.metaDescription || post.excerpt || "sedekah.je blog post";
	const ogImage =
		post.ogImageUrl ||
		post.coverImageUrl ||
		"https://sedekah.je/sedekahje-og-compressed.png";
	const canonical = `https://sedekah.je/blog/${post.slug}`;

	return {
		title,
		description,
		alternates: { canonical },
		openGraph: {
			title,
			description,
			url: canonical,
			type: "article",
			images: [{ url: ogImage }],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [ogImage],
		},
	};
}

export default async function BlogPostPage({ params }: Props) {
	const { slug } = await params;
	const post = await getPublishedBlogBySlug(slug);

	if (!post) {
		notFound();
	}

	if (!isValidBlogDocument(post.contentJson)) {
		notFound();
	}

	return (
		<>
			<Header />
			<main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 sm:px-6 sm:pt-8 lg:px-8 lg:pb-16">
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink asChild>
								<Link href="/blog">Blog</Link>
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator />
						<BreadcrumbItem>
							<BreadcrumbPage className="line-clamp-1">
								{post.title}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>

				<article className="mt-4 max-w-3xl">
					<h1 className="text-balance text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em] text-foreground sm:text-[40px]">
						{post.title}
					</h1>
					<p className="mt-3 text-sm text-muted-foreground">
						{post.publishedAt ? formatDate(post.publishedAt) : ""}
						{post.authorName ? ` · ${post.authorName}` : ""}
					</p>

					{post.coverImageUrl ? (
						<div className="my-6 overflow-hidden rounded-xl border border-border">
							<Image
								src={post.coverImageUrl}
								alt={post.title}
								width={1200}
								height={630}
								className="h-auto w-full"
							/>
						</div>
					) : null}

					<div className="mt-8">
						<BlogRenderer content={post.contentJson} />
					</div>
				</article>
			</main>
			<PageFooter />
		</>
	);
}
