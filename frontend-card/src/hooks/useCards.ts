import { useState, useEffect, useMemo } from "react";
import type { DebitCard, CardFilters } from "../utils/types";

const API_BASE = "/api";

export const useCards = () => {
  const [allCards, setAllCards] = useState<DebitCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<CardFilters>({});

  useEffect(() => {
    fetch(`${API_BASE}/cards`)
      .then((res) => res.json())
      .then((data: DebitCard[]) => setAllCards(data))
      .catch((err) => console.error("Failed to load cards catalog:", err))
      .finally(() => setLoading(false));
  }, []);

  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      return (
        (!filters.type || card.type === filters.type) &&
        (!filters.cardCategory || card.cardCategory === filters.cardCategory) &&
        (!filters.network || card.network === filters.network) &&
        (!filters.currency || card.currency === filters.currency) &&
        (filters.maxFee === undefined ||
          (filters.maxFee === 0
            ? card.annualFee === 0
            : card.annualFee <= filters.maxFee))
      );
    });
  }, [allCards, filters]);

  const allTypes = useMemo(
    () => [...new Set(allCards.map((c) => c.type))],
    [allCards],
  );

  const allNetworks = useMemo(
    () => [...new Set(allCards.map((c) => c.network))],
    [allCards],
  );

  return { allCards, loading, filters, setFilters, filteredCards, allTypes, allNetworks };
};
