import React from 'react';
import '../styles/globals.css';

export default function MyApp({ Component, pageProps }) {
  return (
    <>
      <div className="app-river-bg" aria-hidden>
        <div className="sun" />
        <div className="cloud cloud-1" />
        <div className="cloud cloud-2" />
        <div className="app-ground" />
        <div className="river-shape" />
      </div>
      <Component {...pageProps} />
    </>
  );
}
