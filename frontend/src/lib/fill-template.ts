/**
 * Splits a translated template such as "{from} pays {amount} to {to}" and swaps each placeholder for
 * the matching node, so rich content (e.g. <strong>) can sit wherever the language puts it.
 */
export function fillTemplate<T>(template: string, nodes: Record<string, T>): (string | T)[] {
  return template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const key = part.match(/^\{(\w+)\}$/)?.[1];
      return key && key in nodes ? nodes[key] : part;
    });
}
