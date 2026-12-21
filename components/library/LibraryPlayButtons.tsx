import { useTranslation } from "react-i18next";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { SearchButton } from "@/components/search/SearchHeader";
import { HeaderIcon } from "@/components/common/HeaderIcon";

/** Tint of a header icon whose button cannot be pressed right now. */
const DISABLED_TINT = "#737373";

interface Props {
  onSearch?: () => void;
  favoritesOnly: boolean;
  onToggleFavorites: () => void;
  onShuffle: () => void;
  /** Nothing to queue, or a queue is already being fetched. */
  disabled: boolean;
}

/** The combined Library adds Search beside Favorites and Shuffle. */
export const LibraryPlayButtons: React.FC<Props> = ({
  onSearch,
  favoritesOnly,
  onToggleFavorites,
  onShuffle,
  disabled,
}) => {
  const { t } = useTranslation();
  const tintColor = disabled ? DISABLED_TINT : "white";

  return (
    <HeaderButtonGroup>
      {onSearch && <SearchButton onPress={onSearch} />}
      <HeaderButton
        onPress={onToggleFavorites}
        accessibilityState={{ selected: favoritesOnly }}
        accessibilityRole='button'
        accessibilityLabel={t("tabs.favorites")}
      >
        <HeaderIcon
          name={favoritesOnly ? "favorited" : "favorite"}
          tintColor={favoritesOnly ? "#f43f5e" : "white"}
        />
      </HeaderButton>
      <HeaderButton
        onPress={onShuffle}
        disabled={disabled}
        accessibilityRole='button'
        accessibilityLabel={t("player.shuffle")}
      >
        <HeaderIcon name='shuffle' tintColor={tintColor} />
      </HeaderButton>
    </HeaderButtonGroup>
  );
};
