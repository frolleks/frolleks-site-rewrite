import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { renderOgImage } from "../../lib/og";

export const prerender = true;

export const getStaticPaths = (async () =>
  (await getCollection("blog")).map((post) => ({
    params: { slug: post.id },
    props: { title: post.data.title, description: post.data.description },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) =>
  new Response(
    new Uint8Array(
      await renderOgImage(props as { title: string; description: string }),
    ),
    { headers: { "Content-Type": "image/png" } },
  );
