am5.ready(function() {

    // Create root element
    var root = am5.Root.new("map");
  
    // Set themes
    root.setThemes([
      am5themes_Animated.new(root)
    ]);
  
    // Create the map chart
    var chart = root.container.children.push(am5map.MapChart.new(root, {
      panX: "rotateX",
      panY: "rotateY",
      projection: am5map.geoOrthographic(),
      paddingBottom: 20,
      paddingTop: 20,
      paddingLeft: 20,
      paddingRight: 20
    }));
  
    // Create a background for the globe (the sea)
    var backgroundSeries = chart.series.push(am5map.MapPolygonSeries.new(root, {}));
    backgroundSeries.mapPolygons.template.setAll({
      fill: am5.color(0x2a355a),
      fillOpacity: 1,
      strokeOpacity: 0
    });
    backgroundSeries.data.push({
      geometry: am5map.getGeoRectangle(90, 180, -90, -180)
    });

    // Create main polygon series for countries ON TOP of background
    var polygonSeries = chart.series.push(am5map.MapPolygonSeries.new(root, {
      geoJSON: am5geodata_worldLow
    }));
  
    polygonSeries.mapPolygons.template.setAll({
      tooltipHTML: "", 
      fill: am5.color(0xcbd5e1), // Default color for countries
      stroke: am5.color(0xffffff),
      strokeWidth: 0.5
    });
  
    polygonSeries.mapPolygons.template.states.create("hover", {
      fill: am5.color(0x94a3b8)
    });
  
    // Add active state for auto-tour
    polygonSeries.mapPolygons.template.states.create("active", {
      fill: am5.color(0x00d26a)
    });
  
    // Prepare data array for amCharts based on exportData
    var amData = [];
    var exportCountries = Object.keys(exportData);
    
    exportCountries.forEach(code => {
      var countryData = exportData[code];
      var companiesHtml = countryData.companies.map(company => `<li>${company}</li>`).join('');
      
      amData.push({
        id: code, // ISO2 code matches worldLow
        tooltipHTML: `<div class="tooltip-container">
                        <div class="tooltip-title">${countryData.name}</div>
                        <ul class="tooltip-list">
                           ${companiesHtml}
                        </ul>
                      </div>`
      });
    });
  
    // Assign tooltip HTML via adapter to handle countries without data
    polygonSeries.mapPolygons.template.adapters.add("tooltipHTML", function(text, target) {
      if (target.dataItem && target.dataItem.dataContext && target.dataItem.dataContext.tooltipHTML) {
        return target.dataItem.dataContext.tooltipHTML;
      }
      
      // For countries without data
      var countryName = target.dataItem ? target.dataItem.dataContext.name : "";
      return `<div class="tooltip-container">
                <div style="font-weight:bold; color: #475569;">${countryName}</div>
                <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 5px;">No export data available</div>
              </div>`;
    });
  
    // Allow polygon settings to override template (e.g. for fill color)
    polygonSeries.mapPolygons.template.setAll({
      templateField: "polygonSettings"
    });
  
    polygonSeries.data.setAll(amData);
  
    // Set up tooltip styling properties inside amCharts
    var tooltip = am5.Tooltip.new(root, {
      getFillFromSprite: false,
      autoTextColor: false
    });
    tooltip.get("background").setAll({
      fill: am5.color(0xffffff),
      stroke: am5.color(0xe2e8f0),
      strokeWidth: 1,
      fillOpacity: 1,
      cornerRadius: 12,
      shadowColor: am5.color(0x000000),
      shadowBlur: 20,
      shadowOffsetX: 0,
      shadowOffsetY: 10,
      shadowOpacity: 0.15
    });
    
    polygonSeries.set("tooltip", tooltip);
  
    // Make stuff animate on load
    chart.appear(1000, 100);
    
    // Sequential auto-tour functionality
    var currentIndex = 0;
    var lastHighlightedItem = null;
    
    function goToNextCountry() {
        if (exportCountries.length === 0) return;
        
        // Hide previous tooltip and remove highlight
        if (lastHighlightedItem && lastHighlightedItem.get("mapPolygon")) {
            var lastPolygon = lastHighlightedItem.get("mapPolygon");
            lastPolygon.states.applyAnimate("default");
            lastPolygon.set("isHover", false);
        }

        var currentCode = exportCountries[currentIndex];
        
        var targetDataItem = null;
        am5.array.each(polygonSeries.dataItems, function(dataItem) {
            if (dataItem.dataContext.id === currentCode) {
                targetDataItem = dataItem;
            }
        });

        if (targetDataItem) {
            var polygon = targetDataItem.get("mapPolygon");
            if (polygon) {
                var centroid = polygon.geoCentroid();
                if (centroid) {
                    // Animate globe rotation to center on the target country
                    chart.animate({
                        key: "rotationX",
                        to: -centroid.longitude,
                        duration: 1500,
                        easing: am5.ease.inOut(am5.ease.cubic)
                    });
                    
                    chart.animate({
                        key: "rotationY",
                        to: -centroid.latitude,
                        duration: 1500,
                        easing: am5.ease.inOut(am5.ease.cubic)
                    });
                    
                    // Wait for rotation to finish, then show the tooltip
                    setTimeout(function() {
                        polygon.states.applyAnimate("active");
                        lastHighlightedItem = targetDataItem;
                        
                        // Explicitly open the tooltip
                        var currentTooltip = polygonSeries.get("tooltip");
                        if (currentTooltip) {
                            currentTooltip.hide(0); // Hide to reset anchor
                            currentTooltip.label.set("html", targetDataItem.dataContext.tooltipHTML); // Force new HTML
                        }
                        
                        // Set data item and show
                        polygonSeries.set("tooltipDataItem", targetDataItem);
                        polygon.showTooltip();
                        
                        // Wait 3 seconds, then proceed to the next country
                        setTimeout(goToNextCountry, 3000);
                    }, 1500); 
                } else {
                    setTimeout(goToNextCountry, 100);
                }
            } else {
                setTimeout(goToNextCountry, 100);
            }
        } else {
            setTimeout(goToNextCountry, 100);
        }
        
        // Move to next index, loop back to 0 if at the end
        currentIndex++;
        if (currentIndex >= exportCountries.length) {
            currentIndex = 0;
        }
    }

    polygonSeries.events.once("datavalidated", function() {
        // Start the tour 1 second after map is loaded
        setTimeout(goToNextCountry, 1000);
    });

  });
