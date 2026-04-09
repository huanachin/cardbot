export type ThemeConfig = {
  header: {
    logoByImg: string | undefined;
    logoByName: string;
    displayShoppingCart: boolean;
    displayUser: boolean;
  };
  landing: {
    backgroundImg: string;
  };
  chat?: {
    backgroundImg?: string;
  };
};
