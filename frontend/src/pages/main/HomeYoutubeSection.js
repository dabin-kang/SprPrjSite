import React from 'react';
import { normalizeChannelUrl, youtubeEmbedUrl, youtubeWatchUrl } from './homeYoutube';

export default function HomeYoutubeSection({ settings }) {
  const videos = (settings?.videos || []).filter(video => video.enabled && youtubeEmbedUrl(video.id));
  if (!videos.length) return null;
  const channelUrl = normalizeChannelUrl(settings.channelUrl);
  return (
    <section className="youtube-section section" aria-label="유튜브 영상">
      <div className="container youtube-container">
        <div className="section-header youtube-header">
          <div>
            <h2 className="section-title">{settings.title}</h2>
            {settings.description && <p className="section-subtitle">{settings.description}</p>}
          </div>
          {channelUrl && <a href={channelUrl} className="section-more" target="_blank" rel="noopener noreferrer">
            유튜브 채널 바로가기 <span aria-hidden="true">↗</span>
          </a>}
        </div>
        <div className="youtube-grid">
          {videos.map(video => (
            <article key={video.id} className="youtube-card">
              <div className="youtube-video">
                <iframe src={youtubeEmbedUrl(video.id)} title={video.title} loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
              </div>
              <div className="youtube-info">
                <h3>{video.title}</h3>
                <a href={youtubeWatchUrl(video.id)} target="_blank" rel="noopener noreferrer" className="youtube-watch-link">YouTube에서 보기 ↗</a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
