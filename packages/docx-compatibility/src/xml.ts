export interface XmlNode {
  nodeType: number
  nodeName: string
  localName?: string
  textContent: string | null
  childNodes: ArrayLike<XmlNode>
  attributes: ArrayLike<{ name: string; localName?: string; value?: string | null; nodeValue?: string | null }>
}

export function localName(node: XmlNode): string {
  return (node.localName || node.nodeName.split(':').pop() || '').toLowerCase()
}

export function children(node: XmlNode): XmlNode[] {
  const result: XmlNode[] = []
  for (let index = 0; index < node.childNodes.length; index += 1) {
    const child = node.childNodes[index]
    if (child && child.nodeType === 1) result.push(child)
  }
  return result
}

export function descendants(node: XmlNode, name: string): XmlNode[] {
  const found: XmlNode[] = []
  const visit = (current: XmlNode) => {
    if (current.nodeType === 1 && localName(current) === name) found.push(current)
    for (const child of children(current)) visit(child)
  }
  visit(node)
  return found
}

export function first(node: XmlNode, name: string): XmlNode | undefined {
  return children(node).find((child) => localName(child) === name)
}

export function attr(node: XmlNode, name: string): string | null {
  for (let index = 0; index < node.attributes.length; index += 1) {
    const attribute = node.attributes[index]
    if (!attribute) continue
    const key = (attribute.localName || attribute.name.split(':').pop() || '').toLowerCase()
    if (key === name.toLowerCase()) return attribute.value ?? attribute.nodeValue ?? null
  }
  return null
}

export function textOf(node: XmlNode): string {
  const chunks: string[] = []
  const visit = (current: XmlNode) => {
    if (localName(current) === 't' || localName(current) === 'deltext') {
      chunks.push(current.textContent ?? '')
      return
    }
    if (localName(current) === 'tab') chunks.push('\t')
    if (localName(current) === 'br') chunks.push('\n')
    for (const child of children(current)) visit(child)
  }
  visit(node)
  return chunks.join('')
}
