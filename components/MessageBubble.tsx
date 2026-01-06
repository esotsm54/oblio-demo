'use client';

import React from 'react';
import dynamic from 'next/dynamic';

// Dynamically import ChartRenderer with no SSR
const ChartRenderer = dynamic(() => import('./ChartRenderer'), {
  ssr: false,
  loading: () => <div className="w-full h-80 bg-gray-100 animate-pulse rounded-lg"></div>
});

interface MessageBubbleProps {
  content: string;
  type: 'text' | 'html';
  role: 'user' | 'assistant';
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ content, type, role }) => {
  const isUser = role === 'user';

  const renderContent = () => {
    if (type === 'text') {
      return <p className="whitespace-pre-wrap leading-relaxed">{content}</p>;
    }

    // Check for custom chart tag: <chart type="..." title="...">JSON_DATA</chart>
    const chartMatch = content.match(/<chart type="([^"]+)"(?: title="([^"]+)")?>([\s\S]*?)<\/chart>/);

    if (chartMatch) {
      const chartType = chartMatch[1];
      const chartTitle = chartMatch[2];
      const jsonString = chartMatch[3];

      let data: any[] = [];
      try {
        data = JSON.parse(jsonString);
      } catch (e) {
        console.error("Failed to parse chart data", e);
        return <div className="text-red-500">Error loading chart data</div>;
      }

      return <ChartRenderer type={chartType} title={chartTitle} data={data} />;
    }

    // Fallback for regular HTML
    return (
      <div
        className="overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  };

  const isChart = content.includes('<chart type=');

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[85%] md:max-w-[70%] rounded-2xl p-4 shadow-sm ${isUser
            ? 'bg-blue-600 text-white rounded-br-none'
            : 'bg-white text-gray-800 rounded-bl-none border border-gray-200'
          } ${isChart ? 'w-full md:min-w-[50%]' : ''}`}
      >
        {renderContent()}
      </div>
    </div>
  );
};
