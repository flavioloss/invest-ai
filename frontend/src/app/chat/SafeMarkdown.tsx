"use client";

import React from 'react';

// Custom inline parser for links, bold, italic, and code.
const parseInline = (text: string): React.ReactNode[] => {
  const regex = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*.*?\*\*|\*.*?\*|`.*?`)/g;
  const splitText = text.split(regex);
  
  return splitText.map((part, index) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/i);
    if (linkMatch) {
      let safeHref: string | null = null;
      try {
        const url = new URL(linkMatch[2]);
        if (url.protocol === "http:" || url.protocol === "https:") safeHref = url.href;
      } catch {
        safeHref = null;
      }
      if (safeHref) {
        return <a key={index} href={safeHref} target="_blank" rel="noopener noreferrer" className="break-words text-emerald-200 underline decoration-emerald-200/40 underline-offset-2 hover:text-emerald-100">{linkMatch[1]}</a>;
      }
      return linkMatch[1];
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-bold text-white">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index} className="italic text-slate-200">{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="px-1.5 py-0.5 bg-slate-950 text-sky-400 font-mono text-xs rounded border border-slate-800/80">{part.slice(1, -1)}</code>;
    }
    return part;
  });
};

export default function SafeMarkdown({ text }: { text: string }) {
  if (!text) return null;

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];
  let codeBlockLang = '';
  
  let inTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];
  
  let inList = false;
  let listItems: string[] = [];
  let isNumbered = false;

  const flushList = (key: number) => {
    if (listItems.length === 0) return;
    const Tag = isNumbered ? 'ol' : 'ul';
    const listClass = isNumbered 
      ? 'list-decimal pl-6 my-2 space-y-1 text-slate-300' 
      : 'list-disc pl-6 my-2 space-y-1 text-slate-300';
      
    elements.push(
      <Tag key={`list-${key}`} className={listClass}>
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">{parseInline(item)}</li>
        ))}
      </Tag>
    );
    listItems = [];
    inList = false;
  };

  const flushTable = (key: number) => {
    if (tableHeaders.length === 0 && tableRows.length === 0) return;
    elements.push(
      <div key={`table-container-${key}`} className="my-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/40 shadow-inner">
        <table className="min-w-full divide-y divide-slate-800 text-sm">
          {tableHeaders.length > 0 && (
            <thead className="bg-slate-900/80">
              <tr>
                {tableHeaders.map((header, idx) => (
                  <th key={idx} className="px-4 py-3 text-left text-xs font-semibold text-slate-200 uppercase tracking-wider border-b border-slate-800">
                    {parseInline(header)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-slate-800/60 bg-slate-950/20">
            {tableRows.map((row, rowIdx) => (
              <tr key={rowIdx} className="hover:bg-slate-900/30 transition-colors">
                {row.map((cell, cellIdx) => (
                  <td key={cellIdx} className="px-4 py-3 text-slate-300 whitespace-nowrap">
                    {parseInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableHeaders = [];
    tableRows = [];
    inTable = false;
  };

  const flushCodeBlock = (key: number) => {
    elements.push(
      <div key={`code-${key}`} className="my-3 rounded-xl border border-slate-800 overflow-hidden bg-slate-950 shadow-lg font-mono text-xs">
        {codeBlockLang && (
          <div className="bg-slate-900 px-4 py-1.5 text-slate-400 border-b border-slate-800/80 text-[10px] flex justify-between items-center">
            <span>{codeBlockLang.toUpperCase()}</span>
          </div>
        )}
        <pre className="p-4 overflow-x-auto text-slate-200 leading-relaxed">
          <code>{codeBlockLines.join('\n')}</code>
        </pre>
      </div>
    );
    codeBlockLines = [];
    codeBlockLang = '';
    inCodeBlock = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code blocks
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        flushCodeBlock(i);
      } else {
        if (inList) flushList(i);
        if (inTable) flushTable(i);
        inCodeBlock = true;
        codeBlockLang = line.trim().slice(3).trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      continue;
    }

    // Tables
    if (line.trim().startsWith('|')) {
      if (inList) flushList(i);
      inTable = true;
      const cells = line.split('|').map(c => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);
      
      const isSeparator = cells.every(c => /^:?-+:?$/.test(c));
      if (isSeparator) {
        continue;
      }

      if (tableHeaders.length === 0) {
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    } else if (inTable) {
      flushTable(i);
    }

    // Headers
    if (line.trim().startsWith('#')) {
      if (inList) flushList(i);
      const level = line.match(/^#+/)?.[0].length || 1;
      const textVal = line.replace(/^#+\s*/, '');
      const headerClasses = level === 1 
        ? 'text-xl font-bold text-white mt-4 mb-2 tracking-tight' 
        : level === 2 
          ? 'text-lg font-bold text-white mt-3 mb-2 tracking-tight' 
          : 'text-base font-semibold text-slate-200 mt-2 mb-1';
      const Tag = `h${Math.min(level + 1, 6)}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      elements.push(<Tag key={i} className={headerClasses}>{parseInline(textVal)}</Tag>);
      continue;
    }

    // Lists
    const bulletMatch = line.match(/^(\s*)[-*+]\s+(.*)/);
    const numberMatch = line.match(/^(\s*)\d+\.\s+(.*)/);

    if (bulletMatch || numberMatch) {
      const match = bulletMatch || numberMatch;
      const isNum = !!numberMatch;
      const content = match![2];
      
      if (!inList) {
        inList = true;
        isNumbered = isNum;
      } else if (isNumbered !== isNum) {
        flushList(i);
        isNumbered = isNum;
        inList = true;
      }
      listItems.push(content);
      continue;
    } else if (inList) {
      flushList(i);
    }

    // Normal text lines
    if (line.trim() === '') {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(<p key={i} className="my-1.5 leading-relaxed text-slate-300 text-sm md:text-base">{parseInline(line)}</p>);
    }
  }

  if (inCodeBlock) flushCodeBlock(lines.length);
  if (inList) flushList(lines.length);
  if (inTable) flushTable(lines.length);

  return <div className="space-y-1 w-full text-slate-300">{elements}</div>;
}
