# Imagem da API para o Render (Docker). Contexto de build: a pasta backend/.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY CifrasLouvor.Api/CifrasLouvor.Api.csproj CifrasLouvor.Api/
RUN dotnet restore CifrasLouvor.Api/CifrasLouvor.Api.csproj
COPY CifrasLouvor.Api/ CifrasLouvor.Api/
RUN dotnet publish CifrasLouvor.Api/CifrasLouvor.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# O Render informa a porta na variável PORT (a API lê sozinha); 8080 é o padrão local.
ENV ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_gcServer=0
USER $APP_UID
ENTRYPOINT ["dotnet", "CifrasLouvor.Api.dll"]
