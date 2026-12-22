import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrentHour } from '../config/timeBasedSettings';
import { OUTSIDE } from '../config/outsideCoordinates';
import { QUALITY, lowerQuality } from '../config/renderQuality';
import { mediaManager } from '../utils/mediaManager';
import { initialSettings, streetTime } from './streetSettings';
import { exportStreetGlb } from './streetExport';

const sources = ['loft', 'furniture', OUTSIDE.car.modelPath, OUTSIDE.gym.modelPath, 'café', 'office', 'the walk to work'];

export default function useStreetControls() {
  const modelRef = useRef();
  const [settings,setSettings] = useState(()=>initialSettings(new URLSearchParams(location.search)));
  const update = patch => setSettings(previous=>({...previous, ...patch}));
  const [hour,setHour] = useState(()=>getCurrentHour());
  useEffect(()=>{
    if (settings.clock !== 'real') return;
    const tick = ()=>setHour(getCurrentHour());
    tick();
    const timer = setInterval(tick,30000);
    return ()=>clearInterval(timer);
  },[settings.clock]);
  const light = useMemo(()=>streetTime(settings.clock,hour),[settings.clock,hour]);
  const [autoQuality,setAutoQuality] = useState('High');
  const qualityName = settings.performanceMode === 'Auto' ? autoQuality : settings.performanceMode;
  const quality = QUALITY[qualityName];
  const lowerAutoQuality = useCallback(()=>setAutoQuality(lowerQuality),[]);
  const [metrics,setMetrics] = useState(null);
  const [loaded,setLoaded] = useState({});
  const onReady = useCallback((id,value)=>{
    setLoaded(previous=>previous[id] === value ? previous : {...previous,[id]:value});
  },[]);
  const ready = sources.every(id=>loaded[id]);

  useEffect(()=>{
    mediaManager.setMasterVolume(settings.enabled ? settings.masterVolume : 0);
  },[settings.enabled,settings.masterVolume]);
  useEffect(()=>()=>mediaManager.setMasterVolume(1),[]);

  const [exportStatus,setExportStatus] = useState('idle');
  useEffect(()=>{
    if (exportStatus !== 'success') return;
    const timer = setTimeout(()=>setExportStatus('idle'),2500);
    return ()=>clearTimeout(timer);
  },[exportStatus]);
  async function onExport() {
    if (!ready || exportStatus === 'exporting') return;
    setExportStatus('exporting');
    try {
      await exportStreetGlb(modelRef.current);
      setExportStatus('success');
    } catch (error) {
      console.error('Street export failed', error);
      setExportStatus('error');
    }
  }
  return {settings,update,light,quality,qualityName,autoQuality,lowerAutoQuality,metrics,setMetrics,
    modelRef,onReady,ready,exportStatus,onExport};
}
