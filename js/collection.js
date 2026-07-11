// Animal Guesser - Collection System
'use strict';

const Collection = (() => {
  function getCollection(user) {
    if (!user || user.isGuest) return [];
    return user.collection || [];
  }

  function unlockAnimal(user, animalId, discoveryImg) {
    if (!user || user.isGuest) return null;
    const col = user.collection || [];
    const existing = col.find(c => c.id === animalId);
    if (existing) {
      existing.timesFound = (existing.timesFound || 1) + 1;
      existing.lastFound = Date.now();
      Auth.saveUserData({ collection: col });
      return { isNew: false, entry: existing };
    } else {
      const newEntry = {
        id: animalId,
        unlockedAt: Date.now(),
        timesFound: 1,
        lastFound: Date.now(),
        discoveryImage: discoveryImg || '',
        discoveryDate: Date.now()
      };
      col.push(newEntry);
      Auth.saveUserData({ collection: col });
      return { isNew: true, entry: newEntry };
    }
  }

  function isUnlocked(user, animalId) {
    const col = getCollection(user);
    return col.some(c => c.id === animalId);
  }

  function getCompletionPercent(user) {
    const total = window.AnimalData.ANIMALS.length;
    const unlocked = getCollection(user).length;
    return Math.round((unlocked / total) * 100);
  }

  function getCollectionByRarity(user) {
    const { ANIMALS, RARITY } = window.AnimalData;
    const col = getCollection(user);
    const colMap = new Map(col.map(c => [c.id, c]));

    const grouped = {};
    Object.keys(RARITY).forEach(r => { grouped[r] = []; });

    ANIMALS.forEach(animal => {
      const entry = colMap.get(animal.id);
      grouped[animal.rarity].push({
        ...animal,
        unlocked: !!entry,
        timesFound: entry?.timesFound || 0,
        unlockedAt: entry?.unlockedAt || null,
        discoveryImage: entry?.discoveryImage || '',
        discoveryDate: entry?.discoveryDate || null
      });
    });

    return grouped;
  }

  return { getCollection, unlockAnimal, isUnlocked, getCompletionPercent, getCollectionByRarity };
})();

window.Collection = Collection;
