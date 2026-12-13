import { fireEvent, screen } from '@testing-library/react-native';
import { HomeScreen } from '../../screens/HomeScreen';
import { getRecommendedHelpers } from '../../services/helpersApi';
import { getMostBookedServices } from '../../services/servicesApi';
import { getPromotions } from '../../services/promotionsApi';
import { mockNavigation, renderWithQuery } from '../../test-utils';

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ customer: { id: '1', name: 'Mary Van Der Berg', email: 'm@x.co' } }),
}));
jest.mock('../../services/helpersApi', () => ({ ...jest.requireActual('../../services/helpersApi'), getRecommendedHelpers: jest.fn() }));
jest.mock('../../services/servicesApi', () => ({ ...jest.requireActual('../../services/servicesApi'), getMostBookedServices: jest.fn() }));
jest.mock('../../services/promotionsApi', () => ({ ...jest.requireActual('../../services/promotionsApi'), getPromotions: jest.fn() }));

const helpers = getRecommendedHelpers as jest.Mock;
const services = getMostBookedServices as jest.Mock;
const promotions = getPromotions as jest.Mock;
const route = { key: 'h', name: 'Home' } as any;

beforeEach(() => {
  helpers.mockReset().mockResolvedValue([]);
  services.mockReset().mockResolvedValue([]);
  promotions.mockReset().mockResolvedValue([]);
});

describe('HomeScreen', () => {
  it('greets the customer by first name', async () => {
    await renderWithQuery(<HomeScreen navigation={mockNavigation()} route={route} />);
    expect(screen.getByText('Hi Mary')).toBeTruthy();
  });

  it('shows empty states instead of blank rails', async () => {
    await renderWithQuery(<HomeScreen navigation={mockNavigation()} route={route} />);
    expect(await screen.findByTestId('home-helpers-empty')).toBeTruthy();
    expect(await screen.findByTestId('home-services-empty')).toBeTruthy();
    expect(await screen.findByTestId('home-perks-empty')).toBeTruthy();
  });

  it('shows an error with retry when a rail fails (e.g. endpoint not deployed)', async () => {
    services.mockRejectedValueOnce(new Error("This isn't available yet."));
    await renderWithQuery(<HomeScreen navigation={mockNavigation()} route={route} />);
    expect(await screen.findByTestId('home-services-error')).toBeTruthy();
    services.mockResolvedValueOnce([]);
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByTestId('home-services-empty')).toBeTruthy();
  });

  it('renders helper cards and opens detail in ChillChat', async () => {
    helpers.mockResolvedValue([
      {
        id: 'h1', name: 'Ada Helper', photoUrl: null, rating: 4.9, jobsCompleted: 12, fee: 30,
        serviceTitle: 'Cleaning', serviceId: 's1', isLiked: false, areaName: 'Burnaby', likesCount: 3,
      },
    ]);
    const navigation = mockNavigation();
    await renderWithQuery(<HomeScreen navigation={navigation} route={route} />);
    await fireEvent.press(await screen.findByText('Ada Helper'));
    expect(navigation.navigate).toHaveBeenCalledWith('ChillChat', { screen: 'HelperDetail', params: { helperId: 'h1' } });
  });
});
