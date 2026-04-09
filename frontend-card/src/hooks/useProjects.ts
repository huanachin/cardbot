import { useState, useEffect, useMemo } from "react";
import type { ProjectItem, ProjectFilters } from "../utils/types";

const API_BASE = "/api";

export const useProjects = () => {
  const [allProjects, setAllProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ProjectFilters>({});

  useEffect(() => {
    fetch(`${API_BASE}/projects`)
      .then((res) => res.json())
      .then((data: ProjectItem[]) => setAllProjects(data))
      .catch((err) => console.error("Failed to load projects:", err))
      .finally(() => setLoading(false));
  }, []);

  const filteredProjects = useMemo(() => {
    return allProjects.filter((p) => {
      return (
        (!filters.district || p.district === filters.district) &&
        (!filters.type || p.type === filters.type) &&
        (!filters.status || p.status === filters.status) &&
        (filters.maxPrice === undefined || p.priceFrom <= filters.maxPrice) &&
        (filters.minBedrooms === undefined || p.bedrooms.some((b) => b >= (filters.minBedrooms ?? 0))) &&
        (filters.minBathrooms === undefined || p.bathrooms.some((b) => b >= (filters.minBathrooms ?? 0))) &&
        (filters.minArea === undefined || p.areaFrom >= filters.minArea || (p.areaTo != null && p.areaTo >= filters.minArea))
      );
    });
  }, [allProjects, filters]);

  const allDistricts = useMemo(() => [...new Set(allProjects.map((p) => p.district))], [allProjects]);
  const allStatuses = useMemo(() => [...new Set(allProjects.map((p) => p.status))], [allProjects]);

  return { allProjects, loading, filters, setFilters, filteredProjects, allDistricts, allStatuses };
};
