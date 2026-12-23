import { getDisplayName, getFiberFromHostInstance, type Fiber } from "bippy";
import {
  getOwnerStack,
  getRawSource,
  getSource,
  getSourceFromSourceMap,
  getSourceMap,
  isSourceFile,
  normalizeFileName,
  type FiberSource,
} from "bippy/source";

export interface Place {
  /** The React component that wrote the element, or its tag when React didn't. */
  component: string;
  file?: string;
  line?: number;
}

const places = new WeakMap<Element, Promise<Place>>();

/** Finds the component behind an element, and the line that wrote it when the app runs in dev. */
export async function locate(element: Element): Promise<Place> {
  const known = places.get(element);
  if (known) return known;
  let host: Element | null = element;
  let fiber: Fiber | null = null;
  while (host && !(fiber = getFiberFromHostInstance(host))) host = parentOf(host);
  // Not remembered: on a server-rendered page React may still be about to claim this element.
  if (!fiber) return { component: `<${element.localName}>` };

  const place = find(element, fiber);
  places.set(element, place);
  return place;
}

async function find(element: Element, fiber: Fiber): Promise<Place> {
  // The owner is whoever wrote the JSX, which is not always the nearest parent: a <Card>
  // doesn't own the copy passed to it as children.
  const component = ownerName(fiber) ?? `<${element.localName}>`;
  try {
    const source = (await serverSource(fiber)) ?? (await getSource(fiber)) ?? (await getOwnerStack(fiber))[0];
    // A path inside .next is compiled output whose source map couldn't be found.
    if (source?.fileName && isSourceFile(source.fileName) && !source.fileName.includes(".next")) {
      return { component, file: withFolder(normalizeFileName(source.fileName), fiber), line: source.lineNumber };
    }
  } catch {
    // Production builds carry no source, and a strict page can block the source map request.
  }
  return { component };
}

const SERVER_FRAME = /^about:\/\/React\/[^/]+\/(.+?)(?:\?\d+)?$/;

/** Server components were compiled on disk, where only Next's dev server can read their source map. */
async function serverSource(fiber: Fiber): Promise<FiberSource | null> {
  const compiled = getRawSource(fiber);
  const onDisk = SERVER_FRAME.exec(compiled?.fileName ?? "")?.[1];
  if (!onDisk || !compiled?.lineNumber) return null;
  const mapUrl = new URL("/__nextjs_source-map", location.origin);
  mapUrl.searchParams.set("filename", decodeURIComponent(onDisk));

  // bippy starts from a script and follows it to its map, so hand it a stand-in for the script.
  const script = `${mapUrl.href}&script`;
  const map = await getSourceMap(script, true, async (url, init) =>
    url === script ? new Response("", { headers: { SourceMap: mapUrl.href } }) : fetch(url, init),
  );
  const source = map && getSourceFromSourceMap(map, compiled.lineNumber, compiled.columnNumber ?? 0);
  return source?.fileName ? { ...source, fileName: source.fileName } : null;
}

/** Steps out of a shadow root to the element that hosts it. */
function parentOf(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/** Vite's source maps name only the file, but the script was served from the file's own folder. */
function withFolder(file: string, fiber: Fiber): string {
  const served = getRawSource(fiber)?.fileName;
  if (file.includes("/") || !served?.startsWith("http")) return file;
  return new URL(file, served).pathname;
}

function ownerName(fiber: Fiber): string | undefined {
  const owner = fiber._debugOwner as (Fiber & { name?: string }) | null | undefined;
  // Server components have no fiber in the browser, only a record with their name.
  if (owner) return owner.name ?? getDisplayName(owner.type) ?? undefined;
  for (let parent = fiber.return; parent; parent = parent.return) {
    if (typeof parent.type === "string") continue;
    const name = getDisplayName(parent.type);
    if (name) return name;
  }
}
