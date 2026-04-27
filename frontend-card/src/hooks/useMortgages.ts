import { useState, useEffect, useMemo } from "react";
import type { MortgageItem, MortgageFilters } from "../utils/types";

const API_BASE = "/api";

export const useMortgages = () => {
  const [allMortgages, setAllMortgages] = useState<MortgageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<MortgageFilters>({});

  useEffect(() => {
    fetch(`${API_BASE}/mortgages`)
      .then((res) => res.json())
      .then((data: MortgageItem[]) => setAllMortgages(data))
      .catch((err) => console.error("Failed to load mortgages:", err))
      .finally(() => setLoading(false));
  }, []);

  const filteredMortgages = useMemo(() => {
    return allMortgages.filter((m) => {
      return (
        (!filters.type || m.type === filters.type) &&
        (filters.maxRate === undefined || m.rateFrom <= filters.maxRate) &&
        (!filters.currency || m.currency === filters.currency || m.currency === "PEN/USD")
      );
    });
  }, [allMortgages, filters]);

  const allTypes = useMemo(() => [...new Set(allMortgages.map((m) => m.type))], [allMortgages]);

  return { allMortgages, loading, filters, setFilters, filteredMortgages, allTypes };
};
