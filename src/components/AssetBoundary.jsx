import React, { Suspense, useEffect } from 'react';
import { Html } from '@react-three/drei';

// Signal a newly mounted model before the next render, independently of
// the delayed loading indicator. This avoids rescanning an unchanged scene.
export const AssetRevision = React.createContext(null);

class AssetError extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { window.dispatchEvent(new Event('house-asset-error')); console.error(`Could not load ${this.props.label}:`, error); }
  render() {
    if (this.state.failed) return <Html center><div role="alert" style={{background:'#302b28',color:'white',padding:12,borderRadius:8,width:220}}>Could not load {this.props.label}. Reload to try again.</div></Html>;
    return this.props.children;
  }
}

function Committed({ id, onReady, delay, children }) {
  const revision=React.useContext(AssetRevision);
  // Free walk and guided visits share one ready flag but mount different
  // actors. Signal a replacement after its private materials are attached,
  // without restarting the loading screen or scanning on every pose.
  React.useLayoutEffect(()=>{
    if(revision) revision.current++;
  },[id,revision,children?.type,children?.key]);
  useEffect(() => {
    const timer = setTimeout(() => onReady(id, true), delay);
    return () => { clearTimeout(timer); onReady(id, false); };
  }, [id, onReady, delay]);
  return children;
}

const noop = () => {};

export default function AssetBoundary({ id, onReady = noop, delay = 0, children }) {
  return <AssetError label={id}><Suspense fallback={null}>
    <Committed id={id} onReady={onReady} delay={delay}>{children}</Committed>
  </Suspense></AssetError>;
}
