import type { ArtifactSection } from "@minerva/shared";

export function slugifyHeading(raw: string): string {
  const base = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-{2,}/g, "-");
  return base || "secao";
}

export function extractMarkdownSections(markdown: string): ArtifactSection[] {
  const sections: ArtifactSection[] = [];
  const usedIds = new Map<string, number>();
  const lines = markdown.split(/\r?\n/);
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^```|^~~~/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{1,3})\s+(.+?)\s*#*$/.exec(trimmed);
    if (!match) continue;

    const level = match[1].length;
    const title = match[2].replace(/[`*_~]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    if (!title) continue;

    const baseId = slugifyHeading(title);
    const count = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;

    sections.push({ id, title, level });
  }

  return sections;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

export function extractHtmlSections(html: string): ArtifactSection[] {
  const sections: ArtifactSection[] = [];
  const seen = new Set<string>();

  // 1. Primary contract: elements with data-minerva-section="..."
  const tagWithSectionRegex = /<([a-z0-9-]+)\b([^>]*\bdata-minerva-section\s*=\s*["']([^"']+)["'][^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagWithSectionRegex.exec(html)) !== null) {
    const attrs = match[2];
    const title = match[3].trim();
    const idMatch = /\bid\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const id = idMatch ? idMatch[1].trim() : slugifyHeading(title);
    if (!title || seen.has(id)) continue;
    seen.add(id);
    sections.push({ id, title, level: 2 });
  }

  if (sections.length > 0) return sections;

  // 2. Fallback: <section id="..."> or <h1|h2 id="...">
  const fallbackRegex = /<(h1|h2|section)\b([^>]*\bid\s*=\s*["']([^"']+)["'][^>]*)>([\s\S]*?)<\/\1>/gi;
  while ((match = fallbackRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = match[2];
    const id = match[3].trim();
    const inner = match[4];
    if (!id || seen.has(id)) continue;

    const ariaLabel = /\baria-label\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1];
    let title = ariaLabel || "";
    if (!title && tag === "section") {
      const hMatch = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(inner);
      title = hMatch ? stripTags(hMatch[1]) : id.replace(/[-_]+/g, " ");
    } else if (!title) {
      title = stripTags(inner);
    }

    title = title.trim();
    if (!title) continue;
    seen.add(id);
    sections.push({ id, title, level: tag === "h1" ? 1 : 2 });
  }

  return sections;
}

/**
 * Tiny zero-dependency postMessage bridge injected into sandboxed HTML artifacts
 * so Minerva's parent viewer can jump to #sections (Priority #1) and drive
 * Presentation Mode (Priority #2) safely across an opaque origin.
 */
const SECTION_BRIDGE_SCRIPT = `<script data-minerva-bridge="true">(function(){
  function findTarget(id){
    if(!id) return null;
    var el = document.getElementById(id);
    if(el) return el;
    var nodes = document.querySelectorAll('[data-minerva-section]');
    for(var i=0;i<nodes.length;i++){
      var raw = (nodes[i].getAttribute('data-minerva-section')||'').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^\\w\\s-]/g,'').trim().replace(/\\s+/g,'-');
      if(raw === id) return nodes[i];
    }
    return null;
  }
  window.addEventListener('message', function(ev){
    var d = ev.data;
    if(!d || typeof d !== 'object') return;
    if(d.type === 'minerva:print'){
      window.print();
      return;
    }
    if(d.type === 'minerva:scrollTo' && d.sectionId){
      var target = findTarget(d.sectionId);
      if(target){
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var prev = target.style.outline;
        target.style.outline = '2px solid #00A6E2';
        target.style.outlineOffset = '4px';
        setTimeout(function(){ target.style.outline = prev; }, 1400);
      }
    }
  });
  try {
    var tracked = Array.prototype.slice.call(document.querySelectorAll('[data-minerva-section], section[id], h1[id], h2[id]'));
    if('IntersectionObserver' in window && tracked.length > 0){
      var io = new IntersectionObserver(function(entries){
        for(var i=0;i<entries.length;i++){
          if(entries[i].isIntersecting){
            var el = entries[i].target;
            var id = el.id || (el.getAttribute('data-minerva-section')||'').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^\\w\\s-]/g,'').trim().replace(/\\s+/g,'-');
            if(id) window.parent.postMessage({ type: 'minerva:activeSection', sectionId: id }, '*');
            break;
          }
        }
      }, { rootMargin: '-15% 0px -70% 0px', threshold: 0.01 });
      tracked.forEach(function(el){ io.observe(el); });
    }
  } catch(e){}
})();</script>`;

export function injectHtmlSectionBridge(html: string): string {
  if (html.includes('data-minerva-bridge="true"')) return html;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${SECTION_BRIDGE_SCRIPT}\n</body>`);
  }
  return `${html}\n${SECTION_BRIDGE_SCRIPT}`;
}
