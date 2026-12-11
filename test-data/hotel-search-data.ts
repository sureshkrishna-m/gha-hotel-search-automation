import { GuestConfiguration } from '../pages/HomePage';
import { SortOption } from '../pages/SearchResultsPage';

export interface HotelSearchCase {
  testId: string;
  destinationQuery: string;
  suggestionText: string;
  checkInOffsetDays: number;
  stayNights: number;
  guests: GuestConfiguration;
  expectedUrlKeyword: string;
  expectedLocationFragment: string;
  applyAvailableOnlyFilter: boolean;
}

export interface SortScenario {
  destinationQuery: string;
  suggestionText: string;
  checkInOffsetDays: number;
  stayNights: number;
  guests: GuestConfiguration;
  sortOption: SortOption;
}

export const HOTEL_SEARCH_TEST_DATA = {
  hotelCollectionFilter: 'Signature Luxury',

  primarySearchAndFilterCase: {
    testId: 'GHA_POS_001',
    destinationQuery: 'Dubai',
    suggestionText: 'Dubai',
    checkInOffsetDays: 35,
    stayNights: 3,
    guests: {
      adults: 2,
      children: 0,
      rooms: 1,
    },
    expectedUrlKeyword: 'Dubai',
    expectedLocationFragment: 'Dubai',
    applyAvailableOnlyFilter: true,
  } satisfies HotelSearchCase,

  additionalSearchCases: [
    {
      testId: 'GHA_POS_003',
      destinationQuery: 'London',
      suggestionText: 'London',
      checkInOffsetDays: 45,
      stayNights: 2,
      guests: {
        adults: 3,
        children: 1,
        rooms: 1,
      },
      expectedUrlKeyword: 'London',
      expectedLocationFragment: 'London',
      applyAvailableOnlyFilter: false,
    },
  ] satisfies HotelSearchCase[],

  sortScenario: {
    destinationQuery: 'Dubai',
    suggestionText: 'Dubai',
    checkInOffsetDays: 38,
    stayNights: 2,
    guests: {
      adults: 2,
      children: 0,
      rooms: 1,
    },
    sortOption: 'priceLowToHigh',
  } satisfies SortScenario,

  negativeCases: {
    emptyDestinationError: 'Please enter a city, country, brand or hotel to start searching.',
    unknownDestinationQuery: 'AtlantisNonExistentCity999',
  },
};
