import { useCallback, useEffect, useRef, useState } from 'react';

export interface GpsPosition {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export type GpsStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'timeout' | 'error';

export function useGeolocation() {
  const [position, setPosition] = useState<GpsPosition | null>(null);
  const [status, setStatus] = useState<GpsStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isWatching, setIsWatching] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  const handleSuccess = useCallback((pos: GeolocationPosition) => {
    setPosition({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy),
      timestamp: pos.timestamp,
    });
    setStatus('granted');
    setErrorMessage('');
  }, []);

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setStatus('denied');
      setErrorMessage(
        'Location permission was denied. Allow location access in your browser settings to show your real GPS position.'
      );
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setStatus('unavailable');
      setErrorMessage(
        'GPS location is currently unavailable on this device. Please ensure device location services are turned on.'
      );
    } else if (err.code === err.TIMEOUT) {
      setStatus('timeout');
      setErrorMessage('Location request timed out. Move to an open area or tap Locate Me to retry.');
    } else {
      setStatus('error');
      setErrorMessage('Unable to retrieve GPS location. Please try again.');
    }
  }, []);

  const locateOnce = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage('Geolocation is not supported by this browser.');
      return;
    }
    setStatus('locating');
    setErrorMessage('');
    navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 15000,
    });
  }, [handleError, handleSuccess]);

  const startWatching = useCallback(
    (onUpdate?: (p: GpsPosition) => void) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('unavailable');
        setErrorMessage('Geolocation is not supported by this browser.');
        return false;
      }
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      setStatus('locating');
      setErrorMessage('');
      setIsWatching(true);
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const next: GpsPosition = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy),
            timestamp: pos.timestamp,
          };
          setPosition(next);
          setStatus('granted');
          setErrorMessage('');
          onUpdate?.(next);
        },
        (err) => {
          handleError(err);
          if (err.code === err.PERMISSION_DENIED) {
            setIsWatching(false);
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
      );
      return true;
    },
    [handleError]
  );

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsWatching(false);
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    position,
    status,
    errorMessage,
    isWatching,
    locateOnce,
    startWatching,
    stopWatching,
  };
}
