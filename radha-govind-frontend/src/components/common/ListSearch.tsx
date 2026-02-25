import React from 'react';

interface Props {
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly placeholder?: string;
}

export default function ListSearch({ value, onChange, placeholder = 'Search...' }: Props) {
  return (
    <div className="w-full md:w-1/2">
      <label htmlFor="search-input" className="sr-only">Search</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10.5 3a7.5 7.5 0 015.94 12.03l4.27 4.27-1.41 1.41-4.27-4.27A7.5 7.5 0 1110.5 3z" fill="currentColor" />
          </svg>
        </span>
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded border border-gray-200 pl-10 pr-3 text-sm placeholder:text-gray-400"
        />
      </div>
    </div>
  );
}
