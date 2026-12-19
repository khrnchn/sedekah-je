import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostMeta } from "@/components/blog/post-meta";
import PageFooter from "@/components/layout/page-footer";
import PageHeader from "@/components/layout/page-header";
import { Header } from "@/components/shared/header";
import PageSection from "@/components/shared/page-section";
import { Button } from "@/components/ui/button";
import { BLOG_PAGE_SIZE } from "@/lib/blog";
import { getFeaturedBlogPost, getPublishedBlogList } from "@/lib/queries/blog";

export const metadata: Metadata = {
	title: "Blog",
	description: "Nota dan kemas kini daripada sedekah.je.",
	alternates: {
		canonical: "https://sedekah.je/blog",
	},
};

type Props = {
	searchParams: Promise<{ page?: string }>;
};

export default async function BlogPage({ searchParams }: Props) {
	const params = await searchParams;
	const page = Number.parseInt(params.page ?? "1", 10) || 1;
	const featured = await getFeaturedBlogPost();
	const list = await getPublishedBlogList(page, BLOG_PAGE_SIZE, featured?.id);
	if (page > list.totalPages) {
		notFound();
	}

	return (
		<>
			<Header />
			<main>
				<PageSection>
					<PageHeader
						title="Blog"
						description="Nota, kemas kini dan cerita daripada sedekah.je."
					/>

					{featured ? (
						<article className="group relative grid overflow-hidden rounded-xl border border-border bg-card transition-colors [overflow-wrap:anywhere] focus-within:ring-2 focus-within:ring-ring hover:border-foreground/25 md:has-[img]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
							{featured.coverImageUrl ? (
								<Image
									src={featured.coverImageUrl}
									alt=""
									width={1200}
									height={630}
									className="aspect-[1200/630] h-full w-full object-cover"
								/>
							) : null}
							<div className="flex max-w-3xl flex-col justify-center gap-3 p-5 sm:p-8">
								<span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
									Pilihan
								</span>
								<h2 className="text-balance text-2xl font-extrabold leading-tight tracking-[-0.025em] text-foreground sm:text-3xl">
									<Link
										href={`/blog/${featured.slug}`}
										className="underline-offset-4 after:absolute after:inset-0 focus-visible:outline-none group-hover:underline"
									>
										{featured.title}
									</Link>
								</h2>
								{featured.excerpt ? (
									<p className="text-muted-foreground">{featured.excerpt}</p>
								) : null}
								<PostMeta
									publishedAt={featured.publishedAt}
									authorName={featured.authorName}
								/>
							</div>
						</article>
					) : null}

					{list.items.length > 0 ? (
						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{list.items.map((post) => (
								<article
									key={post.id}
									className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors [overflow-wrap:anywhere] focus-within:ring-2 focus-within:ring-ring hover:border-foreground/25"
								>
									{post.coverImageUrl ? (
										<Image
											src={post.coverImageUrl}
											alt=""
											width={800}
											height={420}
											className="aspect-[800/420] w-full object-cover"
										/>
									) : null}
									<div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
										<h2 className="text-balance text-lg font-bold leading-snug tracking-[-0.015em] text-foreground">
											<Link
												href={`/blog/${post.slug}`}
												className="underline-offset-4 after:absolute after:inset-0 focus-visible:outline-none group-hover:underline"
											>
												{post.title}
											</Link>
										</h2>
										{post.excerpt ? (
											<p className="line-clamp-3 text-sm text-muted-foreground">
												{post.excerpt}
											</p>
										) : null}
										<div className="mt-auto pt-2">
											<PostMeta
												publishedAt={post.publishedAt}
												authorName={post.authorName}
											/>
										</div>
									</div>
								</article>
							))}
						</div>
					) : !featured ? (
						<p className="rounded-xl border border-dashed border-border px-4 py-16 text-center text-sm text-muted-foreground">
							Belum ada artikel yang diterbitkan.
						</p>
					) : null}

					{list.totalPages > 1 ? (
						<nav
							aria-label="Halaman blog"
							className="flex max-w-3xl flex-wrap items-center justify-center gap-3"
						>
							{list.page > 1 ? (
								<Button asChild variant="outline" size="sm">
									<Link href={`/blog?page=${list.page - 1}`}>Sebelum</Link>
								</Button>
							) : null}
							<span className="text-sm tabular-nums text-muted-foreground">
								Halaman {list.page} daripada {list.totalPages}
							</span>
							{list.page < list.totalPages ? (
								<Button asChild variant="outline" size="sm">
									<Link href={`/blog?page=${list.page + 1}`}>Selepas</Link>
								</Button>
							) : null}
						</nav>
					) : null}
				</PageSection>
			</main>
			<PageFooter />
		</>
	);
}
