{
  description = "Madeira Trails — Interactive Madeira hiking map with live IFCN status, car & bus travel times, and rankings";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = f:
        nixpkgs.lib.genAttrs supportedSystems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAllSystems (pkgs: {
        default = pkgs.buildNpmPackage {
          pname = "madeira-map";
          version = "1.0.0";
          src = pkgs.lib.cleanSource ./.;

          nodejs = pkgs.nodejs_22;
          npmDepsHash = "sha256-YleZrk6rftGnrQr2aJTh7zuzUqjiPyOXnfSOosW2+84=";

          installPhase = ''
            runHook preInstall

            mkdir -p $out/share/madeira-map $out/bin
            cp -r dist $out/share/madeira-map/dist
            cp -r server $out/share/madeira-map/server
            cp package.json $out/share/madeira-map/package.json

            cat > $out/bin/madeira-map <<EOF
            #!${pkgs.runtimeShell}
            export STATIC_DIR="$out/share/madeira-map/dist"
            exec ${pkgs.nodejs_22}/bin/node "$out/share/madeira-map/server/index.mjs" "\$@"
            EOF
            chmod +x $out/bin/madeira-map

            runHook postInstall
          '';

          meta = with pkgs.lib; {
            description = "Interactive Madeira hiking map with live IFCN trail status, car & bus travel times, and rankings";
            license = licenses.mit;
            mainProgram = "madeira-map";
          };
        };
      });

      apps = forAllSystems (pkgs: {
        default = {
          type = "app";
          program = "${self.packages.${pkgs.stdenv.hostPlatform.system}.default}/bin/madeira-map";
        };
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs_22
          ];
        };
      });

      nixosModules.default = { config, lib, pkgs, ... }:
        let
          cfg = config.services.madeira-map;
        in
        {
          options.services.madeira-map = {
            enable = lib.mkEnableOption "Madeira Trails interactive hiking map webapp";

            package = lib.mkOption {
              type = lib.types.package;
              default = self.packages.${pkgs.stdenv.hostPlatform.system}.default;
              description = "The madeira-map package to run.";
            };

            host = lib.mkOption {
              type = lib.types.str;
              default = "127.0.0.1";
              description = "Bind address. Keep 127.0.0.1 when exposing via Pangolin / Newt on the same host.";
            };

            port = lib.mkOption {
              type = lib.types.port;
              default = 3000;
              description = "TCP port to listen on.";
            };

            openFirewall = lib.mkOption {
              type = lib.types.bool;
              default = false;
              description = "Open TCP port in the NixOS firewall (leave false when tunneling through Pangolin).";
            };

            ifcnRefreshMinutes = lib.mkOption {
              type = lib.types.ints.positive;
              default = 15;
              description = "How often to refresh official live trail open/closed status from IFCN Madeira (minutes).";
            };

            cartoApiKeyFile = lib.mkOption {
              type = lib.types.nullOr lib.types.str;
              default = null;
              example = "/run/secrets/carto_api_key";
              description = "Optional runtime file path containing a CARTO basemaps API key (loaded via systemd LoadCredential to proxy Light/Dark tiles server-side without exposing the key).";
            };

            familyMembers = lib.mkOption {
              type = lib.types.listOf lib.types.str;
              default = [ ];
              example = [ "Tim" "Anna" "Mom" ];
              description = "Optional initial list of family member names seeded on first start for shared favorites (more can be added/removed from the UI).";
            };

            defaultOrigin = {
              name = lib.mkOption {
                type = lib.types.nullOr lib.types.str;
                default = null;
                example = "Our Apartment in Funchal";
                description = "Optional server-wide default predefined starting spot label.";
              };
              lat = lib.mkOption {
                type = lib.types.nullOr lib.types.float;
                default = null;
                example = 32.6468;
                description = "Latitude of the predefined starting spot on Madeira.";
              };
              lon = lib.mkOption {
                type = lib.types.nullOr lib.types.float;
                default = null;
                example = -16.9083;
                description = "Longitude of the predefined starting spot on Madeira.";
              };
            };
          };

          config = lib.mkIf cfg.enable {
            networking.firewall.allowedTCPPorts = lib.mkIf cfg.openFirewall [ cfg.port ];

            systemd.services.madeira-map = {
              description = "Madeira Trails Interactive Hiking Map";
              wantedBy = [ "multi-user.target" ];
              after = [ "network-online.target" ];
              wants = [ "network-online.target" ];

              environment =
                {
                  HOST = cfg.host;
                  PORT = toString cfg.port;
                  IFCN_REFRESH_MINUTES = toString cfg.ifcnRefreshMinutes;
                }
                // lib.optionalAttrs (cfg.familyMembers != [ ]) {
                  DEFAULT_FAMILY_MEMBERS = lib.concatStringsSep "," cfg.familyMembers;
                }
                // lib.optionalAttrs (cfg.defaultOrigin.name != null) {
                  DEFAULT_ORIGIN_NAME = cfg.defaultOrigin.name;
                }
                // lib.optionalAttrs (cfg.defaultOrigin.lat != null) {
                  DEFAULT_ORIGIN_LAT = toString cfg.defaultOrigin.lat;
                }
                // lib.optionalAttrs (cfg.defaultOrigin.lon != null) {
                  DEFAULT_ORIGIN_LON = toString cfg.defaultOrigin.lon;
                };

              serviceConfig =
                {
                  ExecStart = "${lib.getExe cfg.package}";
                  Restart = "on-failure";
                  RestartSec = "5s";
                  DynamicUser = true;
                  StateDirectory = "madeira-map";
                  StateDirectoryMode = "0750";
                  NoNewPrivileges = true;
                  PrivateTmp = true;
                  PrivateDevices = true;
                  ProtectSystem = "strict";
                  ProtectHome = true;
                  ProtectKernelTunables = true;
                  ProtectKernelModules = true;
                  ProtectControlGroups = true;
                  RestrictNamespaces = true;
                  LockPersonality = true;
                  CapabilityBoundingSet = "";
                  SystemCallArchitectures = "native";
                }
                // lib.optionalAttrs (cfg.cartoApiKeyFile != null) {
                  LoadCredential = [ "carto_api_key:${cfg.cartoApiKeyFile}" ];
                };
            };
          };
        };
    };
}
