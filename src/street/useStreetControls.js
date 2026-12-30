import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OUTSIDE } from '../config/outsideCoordinates';
import { QUALITY, lowerQuality } from '../config/renderQuality';
import { initialSettings, streetTime } from './streetSettings';
import { exportStreetGlb } from './streetExport';

const sources = ['loft', 'furniture', OUTSIDE.car.modelPath, OUTSIDE.gym.modelPath, 'café',
  'patio', 'beach', 'gym', 'office', 'the walk to work', 'trees', 'ground', 'parked cars'];

export default function useStreetControls() {
  const modelRef = useRef();
  const [settings,setSettings] = useState(()=>initialSettings(new URLSearchParams(location.search)));
  const update = patch => setSettings(previous=>({...previous, ...patch}));
  const [now,setNow] = useState(()=>new Date());
  useEffect(()=>{
    if (settings.clock !== 'real') return;
    let timer;
    const tick = ()=>{
      clearTimeout(timer);
      if (document.hidden) return;
      const instant=new Date();
      setNow(instant);
      timer=setTimeout(tick,30000-instant.getTime()%30000);
    };
    tick();
    document.addEventListener('visibilitychange',tick);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',tick);
    };
  },[settings.clock]);
  const light = useMemo(()=>streetTime(settings.clock,now,settings.date),[settings.clock,now,settings.date]);
  const [autoQuality,setAutoQuality] = useState('High');
  const qualityName = settings.performanceMode === 'Auto' ? autoQuality : settings.performanceMode;
  const quality = QUALITY[qualityName];
  const lowerAutoQuality = useCallback(()=>setAutoQuality(lowerQuality),[]);
  const [metrics,setMetrics] = useState(null);
  const [loaded,setLoaded] = useState({});
  const onReady = useCallback((id,value)=>{
    setLoaded(previous=>previous[id] === value ? previous : {...previous,[id]:value});
  },[]);
  const committed = sources.filter(id=>loaded[id]).length;
  const ready = committed === sources.length;
  // The last step is the first complete frame, after the assets mount.
  const loadingPercent = Math.floor(100*committed/(sources.length+1));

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
    modelRef,onReady,ready,loadingPercent,exportStatus,onExport};
}
