import { useCallback, useEffect, useState } from 'react';
import { INITIAL_MISSION_DATA, emptyMetrics } from '../data/initialData';
import type {
  EvangelismMetrics,
  Fellowship,
  MissionPlanDocument,
  MissionStoreData,
  Missionary,
  PlantingStation,
  QuarterKey,
  SupportPaymentRecord,
} from '../types/mission';

export function useMissionStore(authToken: string | null, onAuthExpired?: () => void) {
  const [data, setData] = useState<MissionStoreData>(INITIAL_MISSION_DATA);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [selectedYear, setSelectedYear] = useState<string>('2019');

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    setIsLoading(true);
    fetch('/api/mission-data', {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })
      .then((res) => {
        if (res.status === 401) {
          onAuthExpired?.();
          throw new Error('Unauthorized');
        }
        if (!res.ok) throw new Error('Failed to load');
        return res.json();
      })
      .then((serverData: MissionStoreData) => {
        if (!active) return;
        setData({
          ...serverData,
          plans: Array.isArray(serverData.plans) ? serverData.plans : [],
        });
      })
      .catch(() => {
        // Keep current in-memory state if offline
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authToken, onAuthExpired]);

  const commit = useCallback(
    (updater: (prev: MissionStoreData) => MissionStoreData) => {
      setData((prev) => {
        const next = {
          ...updater(prev),
          lastUpdated: new Date().toISOString(),
        };
        if (authToken) {
          setIsSaving(true);
          fetch('/api/mission-data', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(next),
          })
            .then((res) => {
              if (res.status === 401) {
                onAuthExpired?.();
              }
            })
            .catch(() => {
              // Offline retains in-memory state for session
            })
            .finally(() => setIsSaving(false));
        }
        return next;
      });
    },
    [authToken, onAuthExpired]
  );

  const resetToDefaults = useCallback(async () => {
    if (!authToken) return false;
    const res = await fetch('/api/mission-data/reset', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });
    if (!res.ok) return false;
    const fresh = (await res.json()) as MissionStoreData;
    setData(fresh);
    return true;
  }, [authToken]);

  const addYear = useCallback(
    (yearLabel: string) => {
      const trimmed = yearLabel.trim();
      if (!trimmed) return;
      commit((prev) => {
        if (prev.availableYears.includes(trimmed)) return prev;
        return {
          ...prev,
          availableYears: [...prev.availableYears, trimmed],
        };
      });
      setSelectedYear(trimmed);
    },
    [commit]
  );

  const addFellowship = useCallback(
    (fellowship: Omit<Fellowship, 'id'>) => {
      const newFel: Fellowship = {
        ...fellowship,
        id: `fel-${Date.now()}`,
      };
      commit((prev) => ({
        ...prev,
        fellowships: [...prev.fellowships, newFel],
      }));
      return newFel.id;
    },
    [commit]
  );

  const updateFellowship = useCallback(
    (id: string, patch: Partial<Fellowship>) => {
      commit((prev) => ({
        ...prev,
        fellowships: prev.fellowships.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [commit]
  );

  const deleteFellowship = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        fellowships: prev.fellowships.filter((f) => f.id !== id),
      }));
    },
    [commit]
  );

  const addMissionary = useCallback(
    (missionary: Omit<Missionary, 'id'>) => {
      const newMis: Missionary = {
        ...missionary,
        id: `mis-${Date.now()}`,
      };
      commit((prev) => ({
        ...prev,
        missionaries: [...prev.missionaries, newMis],
      }));
      return newMis.id;
    },
    [commit]
  );

  const updateMissionary = useCallback(
    (id: string, patch: Partial<Missionary>) => {
      commit((prev) => ({
        ...prev,
        missionaries: prev.missionaries.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    [commit]
  );

  const deleteMissionary = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        missionaries: prev.missionaries.filter((m) => m.id !== id),
        reports: prev.reports.filter((r) => r.missionaryId !== id),
      }));
    },
    [commit]
  );

  const deleteReport = useCallback(
    (reportId: string) => {
      commit((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== reportId),
      }));
    },
    [commit]
  );

  const upsertMissionaryQuarter = useCallback(
    (missionaryId: string, year: string, quarter: QuarterKey, metrics: EvangelismMetrics) => {
      commit((prev) => {
        const years = prev.availableYears.includes(year)
          ? prev.availableYears
          : [...prev.availableYears, year];
        const existingIdx = prev.reports.findIndex(
          (r) => r.missionaryId === missionaryId && r.year === year
        );
        const now = new Date().toISOString();
        if (existingIdx >= 0) {
          const updatedReports = prev.reports.map((r, i) =>
            i === existingIdx
              ? {
                  ...r,
                  updatedAt: now,
                  quarters: {
                    ...r.quarters,
                    [quarter]: metrics,
                  },
                }
              : r
          );
          return { ...prev, availableYears: years, reports: updatedReports };
        }
        return {
          ...prev,
          availableYears: years,
          reports: [
            ...prev.reports,
            {
              id: `rep-${missionaryId}-${year}-${Date.now()}`,
              missionaryId,
              year,
              updatedAt: now,
              quarters: {
                Q1: emptyMetrics(),
                Q2: emptyMetrics(),
                Q3: emptyMetrics(),
                Q4: emptyMetrics(),
                [quarter]: metrics,
              },
            },
          ],
        };
      });
    },
    [commit]
  );

  const addPlantingStation = useCallback(
    (station: Omit<PlantingStation, 'id'>) => {
      const newStation: PlantingStation = {
        ...station,
        id: `ps-${Date.now()}`,
      };
      commit((prev) => ({
        ...prev,
        plantingStations: [newStation, ...prev.plantingStations],
      }));
    },
    [commit]
  );

  const promoteStationToChurch = useCallback(
    (stationId: string, becameChurchYear: string) => {
      commit((prev) => ({
        ...prev,
        plantingStations: prev.plantingStations.map((s) =>
          s.id === stationId
            ? { ...s, status: 'church', becameChurchYear }
            : s
        ),
      }));
    },
    [commit]
  );

  const updatePlantingStation = useCallback(
    (stationId: string, patch: Partial<PlantingStation>) => {
      commit((prev) => ({
        ...prev,
        plantingStations: prev.plantingStations.map((s) =>
          s.id === stationId ? { ...s, ...patch } : s
        ),
      }));
    },
    [commit]
  );

  const deletePlantingStation = useCallback(
    (stationId: string) => {
      commit((prev) => ({
        ...prev,
        plantingStations: prev.plantingStations.filter((s) => s.id !== stationId),
      }));
    },
    [commit]
  );

  const recordSupportPayment = useCallback(
    (record: Omit<SupportPaymentRecord, 'id' | 'recordedAt'>) => {
      const entry: SupportPaymentRecord = {
        ...record,
        id: `pay-${Date.now()}`,
        recordedAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        supportLogs: [entry, ...prev.supportLogs],
      }));
    },
    [commit]
  );

  const upsertPlan = useCallback(
    (plan: Omit<MissionPlanDocument, 'id' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const id = plan.id || `plan-${plan.scopeType}-${plan.fellowshipId || 'zone'}-${Date.now()}`;
      const record: MissionPlanDocument = {
        ...plan,
        id,
        updatedAt: now,
      };
      commit((prev) => {
        const currentPlans = Array.isArray(prev.plans) ? prev.plans : [];
        const years = prev.availableYears.includes(plan.year)
          ? prev.availableYears
          : [...prev.availableYears, plan.year];
        const exists = currentPlans.some((p) => p.id === id);
        return {
          ...prev,
          availableYears: years,
          plans: exists
            ? currentPlans.map((p) => (p.id === id ? record : p))
            : [record, ...currentPlans],
        };
      });
      return id;
    },
    [commit]
  );

  const deletePlan = useCallback(
    (planId: string) => {
      commit((prev) => ({
        ...prev,
        plans: (Array.isArray(prev.plans) ? prev.plans : []).filter((p) => p.id !== planId),
      }));
    },
    [commit]
  );

  const updateDepartmentInfo = useCallback(
    (patch: { departmentName?: string; coordinatorName?: string }) => {
      commit((prev) => ({
        ...prev,
        departmentName: patch.departmentName?.trim() || prev.departmentName,
        coordinatorName: patch.coordinatorName?.trim() || prev.coordinatorName,
      }));
    },
    [commit]
  );

  return {
    data,
    isLoading,
    isSaving,
    selectedYear,
    setSelectedYear,
    addYear,
    addFellowship,
    updateFellowship,
    deleteFellowship,
    addMissionary,
    updateMissionary,
    deleteMissionary,
    upsertMissionaryQuarter,
    deleteReport,
    addPlantingStation,
    promoteStationToChurch,
    updatePlantingStation,
    deletePlantingStation,
    recordSupportPayment,
    upsertPlan,
    deletePlan,
    updateDepartmentInfo,
    resetToDefaults,
  };
}
